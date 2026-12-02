package com.example.voluntariadosapp

import java.io.Serializable

data class Voluntariado(
    val id: String = "",
    val titulo: String = "",
    val categoria: String = "Ambiental",
    val fecha: String = "",
    val lugar: String = "",
    var cuposTotales: Int = 0,
    var cupos: Int = 0,
    val horas: Int = 0,
    val organizador: String = "",
    val descripcion: String = "",
    val estado: String = "Activo",
    val requisitos: String = "",
    val modalidad: String = "Presencial",
    var inscrito: Boolean = false,
    var inscritoEn: Long = 0L,
    var estadoParticipacion: String = "Activo",
    var horasAcreditadas: Int = 0
) : Serializable
