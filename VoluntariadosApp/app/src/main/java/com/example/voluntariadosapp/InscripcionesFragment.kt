package com.example.voluntariadosapp

import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

class InscripcionesFragment : Fragment() {

    private lateinit var adapter: VoluntariadosAdapter
    private lateinit var tvHorasAcumuladas: TextView
    private lateinit var tvVacio: TextView

    private val repoObserver: () -> Unit = {
        if (isAdded && view != null) {
            actualizarDatos()
        }
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val view = inflater.inflate(R.layout.fragment_inscripciones, container, false)

        tvHorasAcumuladas = view.findViewById(R.id.tvHorasAcumuladas)
        tvVacio = view.findViewById(R.id.tvVacio)

        val recyclerView = view.findViewById<RecyclerView>(R.id.rvInscripciones)
        recyclerView.layoutManager = LinearLayoutManager(requireContext())

        adapter = VoluntariadosAdapter(
            voluntariados = emptyList(),
            showElapsedTime = true
        ) { voluntariado ->
            val intent = Intent(requireContext(), DetalleVoluntariadoActivity::class.java)
            intent.putExtra("ID_VOLUNTARIADO", voluntariado.id)
            startActivity(intent)
        }
        recyclerView.adapter = adapter

        actualizarDatos()
        return view
    }

    override fun onStart() {
        super.onStart()
        VoluntariadoRepository.addObserver(repoObserver)
        actualizarDatos()
    }

    override fun onStop() {
        super.onStop()
        VoluntariadoRepository.removeObserver(repoObserver)
    }

    private fun actualizarDatos() {
        val inscritos = VoluntariadoRepository.getInscritos()
        adapter.updateData(inscritos)

        val horas = VoluntariadoRepository.getTotalHorasAcumuladas()
        tvHorasAcumuladas.text = "Total: $horas Horas de Proyección Acumuladas"

        tvVacio.visibility = if (inscritos.isEmpty()) View.VISIBLE else View.GONE
    }
}
