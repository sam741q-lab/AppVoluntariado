package com.example.voluntariadosapp

import android.content.Intent
import android.os.Bundle
import android.util.Patterns
import android.view.View
import android.widget.ArrayAdapter
import android.widget.AutoCompleteTextView
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.checkbox.MaterialCheckBox
import com.google.android.material.textfield.TextInputEditText

class RegistroActivity : AppCompatActivity() {

    private val escuelasUnamad = listOf(
        "Ingeniería de Sistemas e Informática",
        "Ingeniería Agroindustrial",
        "Ingeniería Forestal y Medio Ambiente",
        "Enfermería",
        "Medicina Veterinaria - Zootecnia",
        "Medicina Humana",
        "Biología",
        "Administración y Negocios Internacionales",
        "Contabilidad y Finanzas",
        "Ecoturismo",
        "Economía",
        "Educación Especialidad Inicial y Especial",
        "Educación Especialidad Matemática y Computación",
        "Educación Especialidad Primaria e Informática",
        "Derecho y Ciencias Políticas"
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.activity_registro)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.registroRoot)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(0, 0, 0, systemBars.bottom)
            insets
        }

        val etCodigo = findViewById<TextInputEditText>(R.id.etCodigoRegistro)
        val etNombres = findViewById<TextInputEditText>(R.id.etNombresRegistro)
        val actvEscuela = findViewById<AutoCompleteTextView>(R.id.actvEscuelaRegistro)
        val etCiclo = findViewById<TextInputEditText>(R.id.etCicloRegistro)
        val etTelefono = findViewById<TextInputEditText>(R.id.etTelefonoRegistro)
        val etCorreo = findViewById<TextInputEditText>(R.id.etCorreoRegistro)
        val etPassword = findViewById<TextInputEditText>(R.id.etPasswordRegistro)
        val etConfirm = findViewById<TextInputEditText>(R.id.etConfirmPasswordRegistro)
        val cbTerminos = findViewById<MaterialCheckBox>(R.id.cbTerminosRegistro)
        val btnVerTerminos = findViewById<MaterialButton>(R.id.btnVerTerminosRegistro)
        val progress = findViewById<ProgressBar>(R.id.progressRegistro)
        val btnCrear = findViewById<MaterialButton>(R.id.btnCrearCuenta)
        val btnVolver = findViewById<MaterialButton>(R.id.btnVolverLogin)

        actvEscuela.setAdapter(
            ArrayAdapter(this, android.R.layout.simple_dropdown_item_1line, escuelasUnamad)
        )

        btnVerTerminos.setOnClickListener {
            TerminosCondicionesDialog.mostrar(this) {
                cbTerminos.isChecked = true
            }
        }

        btnVolver.setOnClickListener { finish() }

        btnCrear.setOnClickListener {
            val codigo = etCodigo.text?.toString()?.trim().orEmpty()
            val nombres = etNombres.text?.toString()?.trim().orEmpty()
            val escuela = actvEscuela.text?.toString()?.trim().orEmpty()
            val ciclo = etCiclo.text?.toString()?.trim().orEmpty()
            val telefono = etTelefono.text?.toString()?.trim().orEmpty()
            val correo = etCorreo.text?.toString()?.trim().orEmpty()
            val pass = etPassword.text?.toString().orEmpty()
            val confirm = etConfirm.text?.toString().orEmpty()

            if (!codigo.matches(Regex("^[a-zA-Z0-9_-]{2,25}$"))) {
                etCodigo.error = "Usa letras o números sin espacios (2 a 25 caracteres)"
                etCodigo.requestFocus()
                return@setOnClickListener
            }
            if (nombres.length < 3) {
                etNombres.error = "Ingresa tus nombres y apellidos completos"
                etNombres.requestFocus()
                return@setOnClickListener
            }
            if (escuela.length < 3) {
                actvEscuela.error = "Selecciona o escribe tu Escuela Profesional"
                actvEscuela.requestFocus()
                return@setOnClickListener
            }
            if (correo.isNotEmpty() && !Patterns.EMAIL_ADDRESS.matcher(correo).matches()) {
                etCorreo.error = "Ingresa un correo válido o déjalo vacío"
                etCorreo.requestFocus()
                return@setOnClickListener
            }
            if (pass.length < 6) {
                etPassword.error = "Mínimo 6 caracteres"
                etPassword.requestFocus()
                return@setOnClickListener
            }
            if (pass != confirm) {
                etConfirm.error = "Las contraseñas no coinciden"
                etConfirm.requestFocus()
                return@setOnClickListener
            }
            if (!cbTerminos.isChecked) {
                Toast.makeText(
                    this,
                    "Debes aceptar los Términos y Condiciones para crear tu cuenta",
                    Toast.LENGTH_SHORT
                ).show()
                cbTerminos.requestFocus()
                return@setOnClickListener
            }

            progress.visibility = View.VISIBLE
            btnCrear.isEnabled = false
            btnVolver.isEnabled = false

            VoluntariadoRepository.registrarEstudiante(
                codigoEstudiante = codigo,
                password = pass,
                nombres = nombres,
                escuelaProfesional = escuela,
                ciclo = ciclo.ifEmpty { "I Ciclo" },
                telefono = telefono,
                correoContacto = correo
            ) { ok, mensaje ->
                progress.visibility = View.GONE
                btnCrear.isEnabled = true
                btnVolver.isEnabled = true
                Toast.makeText(this, mensaje, Toast.LENGTH_LONG).show()
                if (ok) {
                    val intent = Intent(this, MainActivity::class.java)
                    intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
                    startActivity(intent)
                    finish()
                }
            }
        }
    }
}
