package com.example.voluntariadosapp

import android.content.Intent
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ProgressBar
import android.widget.TextView
import androidx.fragment.app.Fragment
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.chip.ChipGroup

class ExplorarFragment : Fragment() {

    private lateinit var adapter: VoluntariadosAdapter
    private lateinit var chipGroup: ChipGroup
    private lateinit var tvSaludo: TextView
    private lateinit var tvEmpty: TextView
    private lateinit var progressBar: ProgressBar

    private val repoObserver: () -> Unit = {
        if (isAdded && view != null) {
            actualizarSaludo()
            aplicarFiltroActual()
        }
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View? {
        val view = inflater.inflate(R.layout.fragment_explorar, container, false)

        tvSaludo = view.findViewById(R.id.tvSaludoExplorar)
        tvEmpty = view.findViewById(R.id.tvEmptyExplorar)
        progressBar = view.findViewById(R.id.progressExplorar)
        chipGroup = view.findViewById(R.id.chipGroup)

        val recyclerView = view.findViewById<RecyclerView>(R.id.rvVoluntariados)
        recyclerView.layoutManager = LinearLayoutManager(requireContext())

        adapter = VoluntariadosAdapter(
            voluntariados = VoluntariadoRepository.voluntariados,
            showElapsedTime = false
        ) { voluntariado ->
            val intent = Intent(requireContext(), DetalleVoluntariadoActivity::class.java)
            intent.putExtra("ID_VOLUNTARIADO", voluntariado.id)
            startActivity(intent)
        }
        recyclerView.adapter = adapter

        if (VoluntariadoRepository.voluntariados.isEmpty()) {
            progressBar.visibility = View.VISIBLE
        }

        chipGroup.setOnCheckedStateChangeListener { _, _ ->
            aplicarFiltroActual()
        }

        actualizarSaludo()
        aplicarFiltroActual()
        return view
    }

    override fun onStart() {
        super.onStart()
        VoluntariadoRepository.addObserver(repoObserver)
        VoluntariadoRepository.startRealtimeSync()
    }

    override fun onStop() {
        super.onStop()
        VoluntariadoRepository.removeObserver(repoObserver)
    }

    private fun actualizarSaludo() {
        val perfil = VoluntariadoRepository.perfilActual
        if (perfil != null && perfil.nombres.isNotBlank()) {
            tvSaludo.text = "Hola, ${perfil.nombres} • Cód. ${perfil.codigoEstudiante}"
        } else {
            tvSaludo.text = "Voluntariado Universitario • Puerto Maldonado"
        }
    }

    private fun aplicarFiltroActual() {
        progressBar.visibility = View.GONE
        val categoria = when (chipGroup.checkedChipId) {
            R.id.chipAmbiental -> "Ambiental"
            R.id.chipEducativo -> "Educativo"
            R.id.chipSocial -> "Social"
            R.id.chipSalud -> "Salud"
            else -> "Todos"
        }

        val lista = if (categoria == "Todos") {
            VoluntariadoRepository.voluntariados.toList()
        } else {
            VoluntariadoRepository.voluntariados.filter { it.categoria == categoria }
        }

        adapter.updateData(lista)
        tvEmpty.visibility = if (lista.isEmpty()) View.VISIBLE else View.GONE
    }
}
