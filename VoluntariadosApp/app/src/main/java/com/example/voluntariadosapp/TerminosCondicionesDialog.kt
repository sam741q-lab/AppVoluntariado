package com.example.voluntariadosapp

import android.content.Context
import android.util.TypedValue
import android.widget.ScrollView
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.core.text.HtmlCompat
import com.google.android.material.dialog.MaterialAlertDialogBuilder

object TerminosCondicionesDialog {

    private const val TERMINOS_HTML = """
        <b>1. Uso institucional</b><br/>
        Esta aplicación es de uso exclusivo para estudiantes de la UNAMAD con el fin de consultar e inscribirse en programas de voluntariado y proyección social organizados por la DPSEU, facultades y escuelas profesionales.<br/><br/>
        <b>2. Cuenta y veracidad de datos</b><br/>
        El estudiante debe registrarse con su código universitario real y datos académicos verídicos. La cuenta es personal e intransferible.<br/><br/>
        <b>3. Compromiso y gestión de cupos</b><br/>
        Cada inscripción reserva un cupo oficial. El voluntario se compromete a asistir puntualmente y cumplir los requisitos de la actividad, o cancelar su inscripción con anticipación para liberar el cupo.<br/><br/>
        <b>4. Acreditación de horas</b><br/>
        Las horas de proyección social se acreditan únicamente tras la verificación de asistencia y cumplimiento por parte del responsable del programa.<br/><br/>
        <b>5. Privacidad y seguridad</b><br/>
        Los datos académicos se utilizan solo para fines institucionales y nóminas oficiales de voluntariado. Tu contraseña se almacena encriptada mediante Firebase Authentication y nunca es visible para terceros ni administradores.
    """

    fun mostrar(context: Context, onAceptar: (() -> Unit)? = null) {
        val density = context.resources.displayMetrics.density
        val padH = (24 * density).toInt()
        val padV = (14 * density).toInt()

        val tvContenido = TextView(context).apply {
            text = HtmlCompat.fromHtml(TERMINOS_HTML.trimIndent(), HtmlCompat.FROM_HTML_MODE_LEGACY)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
            setTextColor(ContextCompat.getColor(context, R.color.text_primary))
            setLineSpacing(0f, 1.18f)
            setPadding(padH, padV, padH, padV)
        }

        val scrollView = ScrollView(context).apply {
            addView(tvContenido)
        }

        val builder = MaterialAlertDialogBuilder(context)
            .setTitle("Términos y Condiciones • UNAMAD")
            .setView(scrollView)

        if (onAceptar != null) {
            builder.setPositiveButton("Aceptar") { dialog, _ ->
                onAceptar.invoke()
                dialog.dismiss()
            }
            builder.setNegativeButton("Cerrar") { dialog, _ ->
                dialog.dismiss()
            }
        } else {
            builder.setPositiveButton("Entendido") { dialog, _ ->
                dialog.dismiss()
            }
        }

        builder.show()
    }
}
