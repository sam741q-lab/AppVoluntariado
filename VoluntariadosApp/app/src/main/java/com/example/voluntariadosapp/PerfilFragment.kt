package com.example.voluntariadosapp

import android.content.Intent
import android.os.Bundle
import android.util.Patterns
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.fragment.app.Fragment
import com.google.android.material.button.MaterialButton
import com.google.android.material.textfield.TextInputEditText

class PerfilFragment : Fragment() {

    private lateinit var tvIniciales: TextView
    private lateinit var tvNombreHeader: TextView
    private lateinit var tvCodigoHeader: TextView
    private lateinit var tvAntiguedad: TextView
    private lateinit var tvStatProgramas: TextView
    private lateinit var tvStatHoras: TextView
    private lateinit var tvStatCompletados: TextView
    private lateinit var pbMetaHoras: ProgressBar
    private lateinit var tvMetaDetalle: TextView

    private lateinit var etCodigo: TextInputEditText
    private lateinit var etNombres: TextInputEditText
    private lateinit var etEscuela: TextInputEditText
    private lateinit var etCiclo: TextInputEditText
    private lateinit var etTelefono: TextInputEditText
    private lateinit var etCorreo: TextInputEditText
    private lateinit var etBio: TextInputEditText
    private lateinit var btnGuardar: MaterialButton
    private lateinit var btnCerrarSesion: MaterialButton

    private var camposInicializados = false

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val view = inflater.inflate(R.layout.fragment_perfil, container, false)

        tvIniciales = view.findViewById(R.id.tvInicialesPerfil)
        tvNombreHeader = view.findViewById(R.id.tvNombreHeaderPerfil)
        tvCodigoHeader = view.findViewById(R.id.tvCodigoHeaderPerfil)
        tvAntiguedad = view.findViewById(R.id.tvAntiguedadPerfil)
        tvStatProgramas = view.findViewById(R.id.tvStatProgramas)
        tvStatHoras = view.findViewById(R.id.tvStatHoras)
        tvStatCompletados = view.findViewById(R.id.tvStatCompletados)
        pbMetaHoras = view.findViewById(R.id.pbMetaHoras)
        tvMetaDetalle = view.findViewById(R.id.tvMetaDetalle)

        etCodigo = view.findViewById(R.id.etCodigoPerfil)
        etNombres = view.findViewById(R.id.etNombresPerfil)
        etEscuela = view.findViewById(R.id.etEscuelaPerfil)
        etCiclo = view.findViewById(R.id.etCicloPerfil)
        etTelefono = view.findViewById(R.id.etTelefonoPerfil)
        etCorreo = view.findViewById(R.id.etCorreoPerfil)
        etBio = view.findViewById(R.id.etBioPerfil)
        btnGuardar = view.findViewById(R.id.btnGuardar)
        btnCerrarSesion = view.findViewById(R.id.btnCerrarSesion)

        btnGuardar.setOnClickListener {
            guardarPerfil()
        }

        view.findViewById<MaterialButton>(R.id.btnVerTerminosPerfil).setOnClickListener {
            TerminosCondicionesDialog.mostrar(requireContext())
        }

        btnCerrarSesion.setOnClickListener {
            VoluntariadoRepository.cerrarSesion()
            val intent = Intent(requireContext(), LoginActivity::class.java)
            intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
            startActivity(intent)
            requireActivity().finish()
        }

        cargarDatosConPipeline()
        return view
    }

    override fun onResume() {
        super.onResume()
        cargarDatosConPipeline()
    }

    private fun cargarDatosConPipeline() {
        VoluntariadoRepository.fetchPerfilConEstadisticasPipeline { perfil, inscritos, horas, completados ->
            if (!isAdded || view == null) return@fetchPerfilConEstadisticasPipeline

            tvStatProgramas.text = inscritos.toString()
            tvStatHoras.text = "$horas h"
            tvStatCompletados.text = completados.toString()
            pbMetaHoras.progress = minOf(60, horas)
            tvMetaDetalle.text = "Meta referencial universitaria: $horas / 60 horas"

            if (perfil != null) {
                tvIniciales.text = obtenerIniciales(perfil.nombres)
                tvNombreHeader.text = perfil.nombres
                tvCodigoHeader.text = "Código Universitario: ${perfil.codigoEstudiante}"
                tvAntiguedad.text = "Registrado hace ${VoluntariadoRepository.formatElapsedTime(perfil.creadoEn)}"

                if (!camposInicializados) {
                    etCodigo.setText(perfil.codigoEstudiante)
                    etNombres.setText(perfil.nombres)
                    etEscuela.setText(perfil.escuelaProfesional)
                    etCiclo.setText(perfil.ciclo)
                    etTelefono.setText(perfil.telefono)
                    etCorreo.setText(perfil.correoContacto)
                    etBio.setText(perfil.bio)
                    camposInicializados = true
                }
            }
        }
    }

    private fun guardarPerfil() {
        val nombres = etNombres.text?.toString()?.trim().orEmpty()
        val escuela = etEscuela.text?.toString()?.trim().orEmpty()
        val ciclo = etCiclo.text?.toString()?.trim().orEmpty()
        val telefono = etTelefono.text?.toString()?.trim().orEmpty()
        val correo = etCorreo.text?.toString()?.trim().orEmpty()
        val bio = etBio.text?.toString()?.trim().orEmpty()

        if (nombres.length < 3) {
            etNombres.error = "Ingresa tu nombre completo"
            return
        }
        if (escuela.length < 3) {
            etEscuela.error = "Ingresa tu Escuela Profesional"
            return
        }
        if (correo.isNotEmpty() && !Patterns.EMAIL_ADDRESS.matcher(correo).matches()) {
            etCorreo.error = "Correo inválido"
            return
        }

        btnGuardar.isEnabled = false
        VoluntariadoRepository.actualizarPerfil(
            nombres = nombres,
            escuelaProfesional = escuela,
            ciclo = ciclo,
            telefono = telefono,
            correoContacto = correo,
            bio = bio
        ) { ok, mensaje ->
            if (!isAdded) return@actualizarPerfil
            btnGuardar.isEnabled = true
            Toast.makeText(requireContext(), mensaje, Toast.LENGTH_SHORT).show()
            if (ok) {
                camposInicializados = false
                cargarDatosConPipeline()
            }
        }
    }

    private fun obtenerIniciales(nombre: String): String {
        val partes = nombre.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        return when {
            partes.size >= 2 -> "${partes[0].first()}${partes[1].first()}".uppercase()
            partes.size == 1 -> partes[0].take(2).uppercase()
            else -> "UN"
        }
    }
}
