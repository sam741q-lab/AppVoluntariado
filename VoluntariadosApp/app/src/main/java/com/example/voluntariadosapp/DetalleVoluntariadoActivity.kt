package com.example.voluntariadosapp

import android.os.Bundle
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.button.MaterialButton

class DetalleVoluntariadoActivity : AppCompatActivity() {

    private var idVoluntariado: String? = null
    private var procesando = false

    private val repoObserver: () -> Unit = {
        renderizarDetalle()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.activity_detalle_voluntariado)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.bottomBar)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(16, 16, 16, systemBars.bottom + 16)
            insets
        }

        idVoluntariado = intent.getStringExtra("ID_VOLUNTARIADO")
        if (idVoluntariado.isNullOrBlank()) {
            Toast.makeText(this, "Error al cargar el programa", Toast.LENGTH_SHORT).show()
            finish()
            return
        }

        findViewById<MaterialButton>(R.id.btnVolverDetalle).setOnClickListener {
            finish()
        }

        findViewById<MaterialButton>(R.id.btnAccion).setOnClickListener {
            val id = idVoluntariado ?: return@setOnClickListener
            if (procesando) return@setOnClickListener

            procesando = true
            val btn = findViewById<MaterialButton>(R.id.btnAccion)
            btn.isEnabled = false
            btn.text = "Procesando..."

            VoluntariadoRepository.toggleInscripcionFirestore(id) { _, _, mensaje ->
                procesando = false
                Toast.makeText(this, mensaje, Toast.LENGTH_SHORT).show()
                renderizarDetalle()
            }
        }

        renderizarDetalle()
    }

    override fun onStart() {
        super.onStart()
        VoluntariadoRepository.addObserver(repoObserver)
        renderizarDetalle()
    }

    override fun onStop() {
        super.onStop()
        VoluntariadoRepository.removeObserver(repoObserver)
    }

    private fun renderizarDetalle() {
        val vol = VoluntariadoRepository.voluntariados.find { it.id == idVoluntariado }
        if (vol == null) {
            return
        }

        findViewById<TextView>(R.id.tvTituloDetalle).text = vol.titulo
        findViewById<TextView>(R.id.tvOrganizadorDetalle).text = "Organiza: ${vol.organizador}"
        findViewById<TextView>(R.id.tvModalidadDetalle).text = vol.modalidad

        val tvCategoria = findViewById<TextView>(R.id.tvCategoriaDetalle)
        tvCategoria.text = vol.categoria

        val colorCategoria = when (vol.categoria) {
            "Ambiental" -> ContextCompat.getColor(this, R.color.amazonia_green)
            "Educativo" -> ContextCompat.getColor(this, R.color.edu_blue)
            "Social" -> ContextCompat.getColor(this, R.color.social_purple)
            "Salud" -> ContextCompat.getColor(this, R.color.health_red)
            else -> ContextCompat.getColor(this, R.color.unamad_primary)
        }
        tvCategoria.setTextColor(colorCategoria)

        findViewById<TextView>(R.id.tvFechaDetalle).text = vol.fecha
        findViewById<TextView>(R.id.tvLugarDetalle).text = vol.lugar
        findViewById<TextView>(R.id.tvHorasDetalle).text = "${vol.horas} Horas de Proyección"
        findViewById<TextView>(R.id.tvDescripcionDetalle).text = vol.descripcion

        val tvReqTitulo = findViewById<TextView>(R.id.tvRequisitosTitulo)
        val tvReqDetalle = findViewById<TextView>(R.id.tvRequisitosDetalle)
        if (vol.requisitos.isNotBlank()) {
            tvReqTitulo.visibility = View.VISIBLE
            tvReqDetalle.visibility = View.VISIBLE
            tvReqDetalle.text = vol.requisitos
        } else {
            tvReqTitulo.visibility = View.GONE
            tvReqDetalle.visibility = View.GONE
        }

        val tvTiempoInscrito = findViewById<TextView>(R.id.tvTiempoInscritoDetalle)
        if (vol.inscrito && vol.inscritoEn > 0L) {
            tvTiempoInscrito.visibility = View.VISIBLE
            tvTiempoInscrito.text =
                "⏱ Llevas en este programa: ${VoluntariadoRepository.formatElapsedTime(vol.inscritoEn)} • Estado: ${vol.estadoParticipacion}"
        } else {
            tvTiempoInscrito.visibility = View.GONE
        }

        val tvCupos = findViewById<TextView>(R.id.tvCuposDetalle)
        val btnAccion = findViewById<MaterialButton>(R.id.btnAccion)

        if (procesando) return

        if (vol.inscrito) {
            tvCupos.text = "${vol.cupos} Cupos Libres (Estás inscrito)"
            tvCupos.setTextColor(ContextCompat.getColor(this, R.color.amazonia_green))
            btnAccion.text = "Cancelar Inscripción"
            btnAccion.isEnabled = true
            btnAccion.setBackgroundColor(ContextCompat.getColor(this, R.color.text_secondary))
        } else if (vol.estado != "Activo") {
            tvCupos.text = vol.estado.uppercase()
            tvCupos.setTextColor(ContextCompat.getColor(this, R.color.text_secondary))
            btnAccion.text = "Programa ${vol.estado}"
            btnAccion.isEnabled = false
            btnAccion.setBackgroundColor(ContextCompat.getColor(this, R.color.text_secondary))
        } else if (vol.cupos <= 0) {
            tvCupos.text = "AGOTADO"
            tvCupos.setTextColor(ContextCompat.getColor(this, android.R.color.holo_red_dark))
            btnAccion.text = "Sin Cupos"
            btnAccion.isEnabled = false
            btnAccion.setBackgroundColor(ContextCompat.getColor(this, R.color.text_secondary))
        } else {
            tvCupos.text = "${vol.cupos} de ${maxOf(vol.cupos, vol.cuposTotales)} Cupos"
            tvCupos.setTextColor(ContextCompat.getColor(this, R.color.amazonia_green))
            btnAccion.text = "Inscribirme al Voluntariado"
            btnAccion.isEnabled = true
            btnAccion.setBackgroundColor(ContextCompat.getColor(this, R.color.unamad_accent))
        }
    }
}
