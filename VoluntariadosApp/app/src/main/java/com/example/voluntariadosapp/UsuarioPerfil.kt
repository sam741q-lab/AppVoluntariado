package com.example.voluntariadosapp

data class UsuarioPerfil(
    val uid: String = "",
    val codigoEstudiante: String = "",
    val nombres: String = "",
    val escuelaProfesional: String = "",
    val ciclo: String = "",
    val telefono: String = "",
    val correoContacto: String = "",
    val bio: String = "",
    val rol: String = "estudiante",
    val creadoEn: Long = 0L,
    val actualizadoEn: Long = 0L
)
