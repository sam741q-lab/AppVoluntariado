package com.example.voluntariadosapp

import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthInvalidCredentialsException
import com.google.firebase.auth.FirebaseAuthInvalidUserException
import com.google.firebase.auth.FirebaseAuthUserCollisionException
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FirebaseFirestoreException
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.pipeline.AggregateFunction
import com.google.firebase.firestore.pipeline.Expression

object VoluntariadoRepository {

    const val DATABASE_ID = "voluntariados-db"

    private val auth: FirebaseAuth
        get() = FirebaseAuth.getInstance()

    private val db: FirebaseFirestore
        get() = FirebaseFirestore.getInstance(DATABASE_ID)

    val voluntariados = mutableListOf<Voluntariado>()
    var perfilActual: UsuarioPerfil? = null
        private set

    private data class InscripcionInfo(
        val programaId: String,
        val inscritoEn: Long,
        val estadoParticipacion: String,
        val horasAcreditadas: Int
    )

    private var rawProgramasMap = linkedMapOf<String, Voluntariado>()
    private var misInscripcionesMap = mutableMapOf<String, InscripcionInfo>()

    private var programasListener: ListenerRegistration? = null
    private var inscripcionesListener: ListenerRegistration? = null
    private var perfilListener: ListenerRegistration? = null

    private val dataObservers = mutableSetOf<() -> Unit>()

    fun addObserver(observer: () -> Unit) {
        dataObservers.add(observer)
    }

    fun removeObserver(observer: () -> Unit) {
        dataObservers.remove(observer)
    }

    private fun notifyObservers() {
        val copy = dataObservers.toList()
        copy.forEach { it.invoke() }
    }

    fun toStudentAuthEmail(codigoEstudiante: String): String {
        val clean = codigoEstudiante.trim().lowercase()
        return "est.$clean@voluntariado.unamad.edu.pe"
    }

    fun isStudentLoggedIn(): Boolean {
        val user = auth.currentUser ?: return false
        val email = user.email?.lowercase().orEmpty()
        return email.startsWith("est.") && email.endsWith("@voluntariado.unamad.edu.pe")
    }

    fun loginEstudiante(
        codigoEstudiante: String,
        password: String,
        onResult: (Boolean, String) -> Unit
    ) {
        val authEmail = toStudentAuthEmail(codigoEstudiante)
        auth.signInWithEmailAndPassword(authEmail, password)
            .addOnSuccessListener {
                cargarPerfilActual { perfil ->
                    startRealtimeSync()
                    val saludo = perfil?.nombres ?: codigoEstudiante
                    onResult(true, "¡Bienvenido(a), $saludo!")
                }
            }
            .addOnFailureListener { e ->
                val msg = when (e) {
                    is FirebaseAuthInvalidUserException,
                    is FirebaseAuthInvalidCredentialsException ->
                        "Código universitario o contraseña incorrectos."
                    else -> "Error al iniciar sesión: ${e.localizedMessage ?: "Intenta nuevamente"}"
                }
                onResult(false, msg)
            }
    }

    fun registrarEstudiante(
        codigoEstudiante: String,
        password: String,
        nombres: String,
        escuelaProfesional: String,
        ciclo: String,
        telefono: String,
        correoContacto: String,
        onResult: (Boolean, String) -> Unit
    ) {
        val cleanCodigo = codigoEstudiante.trim()
        val authEmail = toStudentAuthEmail(cleanCodigo)

        auth.createUserWithEmailAndPassword(authEmail, password)
            .addOnSuccessListener { result ->
                val uid = result.user?.uid
                if (uid == null) {
                    onResult(false, "No se pudo obtener el identificador de usuario.")
                    return@addOnSuccessListener
                }
                val now = System.currentTimeMillis()
                val userDoc = hashMapOf<String, Any>(
                    "uid" to uid,
                    "codigoEstudiante" to cleanCodigo,
                    "nombres" to nombres.trim(),
                    "escuelaProfesional" to escuelaProfesional.trim(),
                    "ciclo" to ciclo.trim(),
                    "telefono" to telefono.trim(),
                    "correoContacto" to correoContacto.trim(),
                    "bio" to "",
                    "rol" to "estudiante",
                    "creadoEn" to now,
                    "actualizadoEn" to now
                )

                db.collection("usuarios").document(uid)
                    .set(userDoc)
                    .addOnSuccessListener {
                        perfilActual = UsuarioPerfil(
                            uid = uid,
                            codigoEstudiante = cleanCodigo,
                            nombres = nombres.trim(),
                            escuelaProfesional = escuelaProfesional.trim(),
                            ciclo = ciclo.trim(),
                            telefono = telefono.trim(),
                            correoContacto = correoContacto.trim(),
                            bio = "",
                            rol = "estudiante",
                            creadoEn = now,
                            actualizadoEn = now
                        )
                        startRealtimeSync()
                        onResult(true, "¡Cuenta creada con éxito! Contraseña protegida y encriptada.")
                    }
                    .addOnFailureListener { err ->
                        onResult(false, "Error al guardar ficha estudiantil: ${err.localizedMessage}")
                    }
            }
            .addOnFailureListener { e ->
                val msg = when (e) {
                    is FirebaseAuthUserCollisionException ->
                        "El código universitario $cleanCodigo ya se encuentra registrado."
                    else -> "No se pudo registrar: ${e.localizedMessage ?: "Verifica tu conexión"}"
                }
                onResult(false, msg)
            }
    }

    fun cargarPerfilActual(onLoaded: (UsuarioPerfil?) -> Unit) {
        val uid = auth.currentUser?.uid
        if (uid == null) {
            onLoaded(null)
            return
        }
        db.collection("usuarios").document(uid).get()
            .addOnSuccessListener { snap ->
                if (snap != null && snap.exists()) {
                    perfilActual = parseUsuarioPerfil(uid, snap.data.orEmpty())
                }
                onLoaded(perfilActual)
            }
            .addOnFailureListener {
                onLoaded(perfilActual)
            }
    }

    /**
     * Firestore Enterprise Native Pipeline:
     * Performs a server-side relational lookup on `usuarios` joined with aggregated metrics
     * from `inscripciones` using `.define()`, `.addFields()`, `.aggregate()`, and `.toScalarExpression()`.
     */
    fun fetchPerfilConEstadisticasPipeline(
        onResult: (perfil: UsuarioPerfil?, totalInscritos: Int, totalHoras: Int, completados: Int) -> Unit
    ) {
        val uid = auth.currentUser?.uid
        if (uid == null) {
            onResult(null, 0, 0, 0)
            return
        }

        val pipeline = db.pipeline()
            .collection("usuarios")
            .where(Expression.field("uid").equal(uid))
            .define(Expression.field("uid").alias("student_uid"))
            .addFields(
                db.pipeline()
                    .collection("inscripciones")
                    .where(Expression.field("uid").equal(Expression.variable("student_uid")))
                    .aggregate(
                        AggregateFunction.countAll().alias("totalInscritos"),
                        AggregateFunction.sum("programaHoras").alias("horasTotales")
                    )
                    .toScalarExpression()
                    .alias("estadisticas")
            )

        pipeline.execute()
            .addOnSuccessListener { snapshot ->
                val first = snapshot.results.firstOrNull()
                if (first != null) {
                    val data = first.getData()
                    val perfil = parseUsuarioPerfil(uid, data)
                    perfilActual = perfil

                    val statsMap = data["estadisticas"] as? Map<*, *>
                    val inscritos = (statsMap?.get("totalInscritos") as? Number)?.toInt()
                        ?: getInscritos().size
                    val horas = (statsMap?.get("horasTotales") as? Number)?.toInt()
                        ?: getTotalHorasAcumuladas()
                    val completados = getInscritos().count { it.estadoParticipacion == "Completado" }
                    onResult(perfil, inscritos, horas, completados)
                } else {
                    onResult(perfilActual, getInscritos().size, getTotalHorasAcumuladas(), 0)
                }
            }
            .addOnFailureListener {
                val completados = getInscritos().count { it.estadoParticipacion == "Completado" }
                onResult(perfilActual, getInscritos().size, getTotalHorasAcumuladas(), completados)
            }
    }

    fun actualizarPerfil(
        nombres: String,
        escuelaProfesional: String,
        ciclo: String,
        telefono: String,
        correoContacto: String,
        bio: String,
        onResult: (Boolean, String) -> Unit
    ) {
        val current = perfilActual
        val uid = auth.currentUser?.uid
        if (uid == null || current == null) {
            onResult(false, "Sesión no disponible.")
            return
        }

        val now = System.currentTimeMillis()
        val updatedDoc = hashMapOf<String, Any>(
            "uid" to uid,
            "codigoEstudiante" to current.codigoEstudiante,
            "nombres" to nombres.trim(),
            "escuelaProfesional" to escuelaProfesional.trim(),
            "ciclo" to ciclo.trim(),
            "telefono" to telefono.trim(),
            "correoContacto" to correoContacto.trim(),
            "bio" to bio.trim(),
            "rol" to "estudiante",
            "creadoEn" to current.creadoEn,
            "actualizadoEn" to now
        )

        db.collection("usuarios").document(uid)
            .set(updatedDoc)
            .addOnSuccessListener {
                perfilActual = current.copy(
                    nombres = nombres.trim(),
                    escuelaProfesional = escuelaProfesional.trim(),
                    ciclo = ciclo.trim(),
                    telefono = telefono.trim(),
                    correoContacto = correoContacto.trim(),
                    bio = bio.trim(),
                    actualizadoEn = now
                )
                notifyObservers()
                onResult(true, "Perfil actualizado correctamente en Firebase.")
            }
            .addOnFailureListener { e ->
                onResult(false, "Error al guardar cambios: ${e.localizedMessage}")
            }
    }

    fun startRealtimeSync() {
        val uid = auth.currentUser?.uid ?: return

        if (perfilListener == null) {
            perfilListener = db.collection("usuarios").document(uid)
                .addSnapshotListener { snap, _ ->
                    if (snap != null && snap.exists()) {
                        perfilActual = parseUsuarioPerfil(uid, snap.data.orEmpty())
                        notifyObservers()
                    }
                }
        }

        if (programasListener == null) {
            programasListener = db.collection("programas")
                .addSnapshotListener { snap, _ ->
                    if (snap != null) {
                        val nextMap = linkedMapOf<String, Voluntariado>()
                        val docsSorted = snap.documents.sortedByDescending {
                            (it.get("creadoEn") as? Number)?.toLong() ?: 0L
                        }
                        for (doc in docsSorted) {
                            val cupos = (doc.get("cupos") as? Number)?.toInt() ?: 0
                            val cuposTotales = (doc.get("cuposTotales") as? Number)?.toInt() ?: cupos
                            val horas = (doc.get("horas") as? Number)?.toInt() ?: 0
                            nextMap[doc.id] = Voluntariado(
                                id = doc.id,
                                titulo = doc.getString("titulo").orEmpty(),
                                categoria = doc.getString("categoria") ?: "Ambiental",
                                fecha = doc.getString("fecha").orEmpty(),
                                lugar = doc.getString("lugar").orEmpty(),
                                cuposTotales = cuposTotales,
                                cupos = cupos,
                                horas = horas,
                                organizador = doc.getString("organizador").orEmpty(),
                                descripcion = doc.getString("descripcion").orEmpty(),
                                estado = doc.getString("estado") ?: "Activo",
                                requisitos = doc.getString("requisitos").orEmpty(),
                                modalidad = doc.getString("modalidad") ?: "Presencial"
                            )
                        }
                        rawProgramasMap = nextMap
                        rebuildMergedList()
                    }
                }
        }

        if (inscripcionesListener == null) {
            inscripcionesListener = db.collection("inscripciones")
                .whereEqualTo("uid", uid)
                .addSnapshotListener { snap, _ ->
                    if (snap != null) {
                        val nextInsc = mutableMapOf<String, InscripcionInfo>()
                        for (doc in snap.documents) {
                            val progId = doc.getString("programaId") ?: continue
                            val inscritoEn = (doc.get("inscritoEn") as? Number)?.toLong() ?: 0L
                            val estadoPart = doc.getString("estadoParticipacion") ?: "Activo"
                            val acreditadas = (doc.get("horasAcreditadas") as? Number)?.toInt() ?: 0
                            nextInsc[progId] = InscripcionInfo(
                                programaId = progId,
                                inscritoEn = inscritoEn,
                                estadoParticipacion = estadoPart,
                                horasAcreditadas = acreditadas
                            )
                        }
                        misInscripcionesMap = nextInsc
                        rebuildMergedList()
                    }
                }
        }
    }

    private fun rebuildMergedList() {
        voluntariados.clear()
        for ((id, base) in rawProgramasMap) {
            val info = misInscripcionesMap[id]
            voluntariados.add(
                base.copy(
                    inscrito = info != null,
                    inscritoEn = info?.inscritoEn ?: 0L,
                    estadoParticipacion = info?.estadoParticipacion ?: "Activo",
                    horasAcreditadas = info?.horasAcreditadas ?: 0
                )
            )
        }
        notifyObservers()
    }

    fun toggleInscripcionFirestore(
        programaId: String,
        onResult: (Boolean, Boolean, String) -> Unit
    ) {
        val uid = auth.currentUser?.uid
        if (uid == null) {
            onResult(false, false, "Debes iniciar sesión primero.")
            return
        }

        val progRef = db.collection("programas").document(programaId)
        val inscId = "${uid}_$programaId"
        val inscRef = db.collection("inscripciones").document(inscId)
        val perfil = perfilActual

        db.runTransaction { tx ->
            val progSnap = tx.get(progRef)
            if (!progSnap.exists()) {
                throw FirebaseFirestoreException(
                    "El programa ya no existe.",
                    FirebaseFirestoreException.Code.NOT_FOUND
                )
            }
            val inscSnap = tx.get(inscRef)
            val now = System.currentTimeMillis()
            val cuposActuales = (progSnap.get("cupos") as? Number)?.toInt() ?: 0
            val cuposTotales = (progSnap.get("cuposTotales") as? Number)?.toInt()
                ?: maxOf(1, cuposActuales)
            val estadoProg = progSnap.getString("estado") ?: "Activo"

            if (inscSnap.exists()) {
                // Cancelar inscripción y devolver 1 cupo atómicamente
                val nextCupos = minOf(cuposTotales, cuposActuales + 1)
                tx.delete(inscRef)
                tx.update(
                    progRef,
                    mapOf(
                        "cupos" to nextCupos,
                        "actualizadoEn" to now
                    )
                )
                false
            } else {
                if (estadoProg != "Activo") {
                    throw IllegalStateException("Este programa no admite inscripciones actualmente ($estadoProg).")
                }
                if (cuposActuales <= 0) {
                    throw IllegalStateException("Lo sentimos, ya no quedan cupos disponibles.")
                }

                val inscPayload = hashMapOf<String, Any>(
                    "uid" to uid,
                    "programaId" to programaId,
                    "codigoEstudiante" to (perfil?.codigoEstudiante ?: ""),
                    "estudianteNombre" to (perfil?.nombres ?: "Estudiante UNAMAD"),
                    "escuelaProfesional" to (perfil?.escuelaProfesional ?: ""),
                    "programaTitulo" to progSnap.getString("titulo").orEmpty(),
                    "programaCategoria" to (progSnap.getString("categoria") ?: "Ambiental"),
                    "programaHoras" to ((progSnap.get("horas") as? Number)?.toInt() ?: 0),
                    "estadoParticipacion" to "Activo",
                    "horasAcreditadas" to 0,
                    "inscritoEn" to now,
                    "actualizadoEn" to now
                )
                tx.set(inscRef, inscPayload)
                tx.update(
                    progRef,
                    mapOf(
                        "cupos" to (cuposActuales - 1),
                        "actualizadoEn" to now
                    )
                )
                true
            }
        }.addOnSuccessListener { ahoraInscrito ->
            val mensaje = if (ahoraInscrito) {
                "¡Inscripción registrada en Firebase!"
            } else {
                "Inscripción cancelada correctamente."
            }
            onResult(true, ahoraInscrito, mensaje)
        }.addOnFailureListener { e ->
            onResult(false, false, e.message ?: "No se pudo procesar la inscripción.")
        }
    }

    fun getInscritos(): List<Voluntariado> {
        return voluntariados.filter { it.inscrito }.sortedByDescending { it.inscritoEn }
    }

    fun getTotalHorasAcumuladas(): Int {
        return getInscritos().sumOf { it.horas }
    }

    fun cerrarSesion() {
        programasListener?.remove()
        inscripcionesListener?.remove()
        perfilListener?.remove()
        programasListener = null
        inscripcionesListener = null
        perfilListener = null
        rawProgramasMap.clear()
        misInscripcionesMap.clear()
        voluntariados.clear()
        perfilActual = null
        auth.signOut()
    }

    private fun parseUsuarioPerfil(uid: String, data: Map<String, Any?>): UsuarioPerfil {
        return UsuarioPerfil(
            uid = uid,
            codigoEstudiante = (data["codigoEstudiante"] as? String).orEmpty(),
            nombres = (data["nombres"] as? String).orEmpty(),
            escuelaProfesional = (data["escuelaProfesional"] as? String).orEmpty(),
            ciclo = (data["ciclo"]?.toString()).orEmpty(),
            telefono = (data["telefono"] as? String).orEmpty(),
            correoContacto = (data["correoContacto"] as? String).orEmpty(),
            bio = (data["bio"] as? String).orEmpty(),
            rol = (data["rol"] as? String) ?: "estudiante",
            creadoEn = (data["creadoEn"] as? Number)?.toLong() ?: 0L,
            actualizadoEn = (data["actualizadoEn"] as? Number)?.toLong() ?: 0L
        )
    }

    fun formatElapsedTime(timestampMs: Long): String {
        if (timestampMs <= 0L) return "Reciente"
        val diffSec = maxOf(0L, (System.currentTimeMillis() - timestampMs) / 1000L)
        if (diffSec < 60L) return "hace unos segundos"
        val mins = diffSec / 60L
        if (mins < 60L) return "$mins min"
        val hours = mins / 60L
        val remMins = mins % 60L
        if (hours < 24L) {
            return if (remMins > 0L) "${hours}h ${remMins}m" else "$hours horas"
        }
        val days = hours / 24L
        val remHours = hours % 24L
        if (days < 30L) {
            return if (remHours > 0L) "$days días, ${remHours}h" else "$days días"
        }
        val months = days / 30L
        val remDays = days % 30L
        return if (remDays > 0L) "$months mes(es), $remDays d" else "$months mes(es)"
    }
}
