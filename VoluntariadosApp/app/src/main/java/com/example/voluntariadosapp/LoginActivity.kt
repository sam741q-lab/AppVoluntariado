package com.example.voluntariadosapp

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.textfield.TextInputEditText

class LoginActivity : AppCompatActivity() {

    private lateinit var etCodigo: TextInputEditText
    private lateinit var etPassword: TextInputEditText
    private lateinit var btnIngresar: MaterialButton
    private lateinit var btnIrRegistro: MaterialButton
    private lateinit var progressBar: ProgressBar

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.activity_login)

        ViewCompat.setOnApplyWindowInsetsListener(findViewById(R.id.loginRoot)) { v, insets ->
            val systemBars = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(0, 0, 0, systemBars.bottom)
            insets
        }

        etCodigo = findViewById(R.id.etCodigoLogin)
        etPassword = findViewById(R.id.etPasswordLogin)
        btnIngresar = findViewById(R.id.btnIngresar)
        btnIrRegistro = findViewById(R.id.btnIrRegistro)
        progressBar = findViewById(R.id.progressLogin)

        btnIngresar.setOnClickListener {
            val codigo = etCodigo.text?.toString()?.trim().orEmpty()
            val password = etPassword.text?.toString().orEmpty()

            if (codigo.length < 2) {
                etCodigo.error = "Ingresa tu código universitario"
                etCodigo.requestFocus()
                return@setOnClickListener
            }
            if (password.length < 6) {
                etPassword.error = "La contraseña tiene al menos 6 caracteres"
                etPassword.requestFocus()
                return@setOnClickListener
            }

            setLoading(true)
            VoluntariadoRepository.loginEstudiante(codigo, password) { ok, mensaje ->
                setLoading(false)
                if (ok) {
                    Toast.makeText(this, mensaje, Toast.LENGTH_SHORT).show()
                    irAMain()
                } else {
                    Toast.makeText(this, mensaje, Toast.LENGTH_LONG).show()
                }
            }
        }

        btnIrRegistro.setOnClickListener {
            startActivity(Intent(this, RegistroActivity::class.java))
        }

        findViewById<MaterialButton>(R.id.btnVerTerminosLogin).setOnClickListener {
            TerminosCondicionesDialog.mostrar(this)
        }
    }

    override fun onStart() {
        super.onStart()
        if (VoluntariadoRepository.isStudentLoggedIn()) {
            setLoading(true)
            VoluntariadoRepository.cargarPerfilActual {
                setLoading(false)
                irAMain()
            }
        }
    }

    private fun setLoading(loading: Boolean) {
        progressBar.visibility = if (loading) View.VISIBLE else View.GONE
        btnIngresar.isEnabled = !loading
        btnIrRegistro.isEnabled = !loading
    }

    private fun irAMain() {
        val intent = Intent(this, MainActivity::class.java)
        intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
        startActivity(intent)
        finish()
    }
}
