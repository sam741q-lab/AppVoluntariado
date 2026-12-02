package com.example.voluntariadosapp

import android.content.res.ColorStateList
import android.graphics.Color
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.RecyclerView

class VoluntariadosAdapter(
    private var voluntariados: List<Voluntariado>,
    private val showElapsedTime: Boolean = false,
    private val onItemClick: (Voluntariado) -> Unit
) : RecyclerView.Adapter<VoluntariadosAdapter.ViewHolder>() {

    class ViewHolder(view: View) : RecyclerView.ViewHolder(view) {
        val viewCategoriaColor: View = view.findViewById(R.id.viewCategoriaColor)
        val tvCategoria: TextView = view.findViewById(R.id.tvCategoria)
        val tvEstado: TextView = view.findViewById(R.id.tvEstado)
        val tvTitulo: TextView = view.findViewById(R.id.tvTitulo)
        val tvFecha: TextView = view.findViewById(R.id.tvFecha)
        val tvLugar: TextView = view.findViewById(R.id.tvLugar)
        val tvTiempoItem: TextView = view.findViewById(R.id.tvTiempoItem)
        val tvHoras: TextView = view.findViewById(R.id.tvHoras)
        val tvCupos: TextView = view.findViewById(R.id.tvCupos)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): ViewHolder {
        val view = LayoutInflater.from(parent.context)
            .inflate(R.layout.item_voluntariado, parent, false)
        return ViewHolder(view)
    }

    override fun onBindViewHolder(holder: ViewHolder, position: Int) {
        val voluntariado = voluntariados[position]
        val context = holder.itemView.context

        holder.tvTitulo.text = voluntariado.titulo
        holder.tvCategoria.text = voluntariado.categoria
        holder.tvFecha.text = voluntariado.fecha
        holder.tvLugar.text = voluntariado.lugar
        holder.tvHoras.text = "${voluntariado.horas} Horas"
        holder.tvCupos.text = "${voluntariado.cupos} Cupos Disp."

        val colorCategoria = when (voluntariado.categoria) {
            "Ambiental" -> ContextCompat.getColor(context, R.color.amazonia_green)
            "Educativo" -> ContextCompat.getColor(context, R.color.edu_blue)
            "Social" -> ContextCompat.getColor(context, R.color.social_purple)
            "Salud" -> ContextCompat.getColor(context, R.color.health_red)
            else -> ContextCompat.getColor(context, R.color.unamad_primary)
        }
        holder.viewCategoriaColor.setBackgroundColor(colorCategoria)
        holder.tvCategoria.setTextColor(colorCategoria)

        if (showElapsedTime && voluntariado.inscritoEn > 0L) {
            holder.tvTiempoItem.visibility = View.VISIBLE
            holder.tvTiempoItem.text = "⏱ Tiempo en el programa: ${VoluntariadoRepository.formatElapsedTime(voluntariado.inscritoEn)}"
        } else {
            holder.tvTiempoItem.visibility = View.GONE
        }

        if (voluntariado.inscrito) {
            holder.tvEstado.visibility = View.VISIBLE
            if (voluntariado.estadoParticipacion == "Completado") {
                holder.tvEstado.text = "ACREDITADO"
                holder.tvEstado.backgroundTintList = ColorStateList.valueOf(
                    ContextCompat.getColor(context, R.color.edu_blue)
                )
            } else {
                holder.tvEstado.text = "INSCRITO"
                holder.tvEstado.backgroundTintList = ColorStateList.valueOf(
                    ContextCompat.getColor(context, R.color.unamad_accent)
                )
            }
            holder.tvCupos.setTextColor(Color.GRAY)
        } else if (voluntariado.estado != "Activo") {
            holder.tvEstado.visibility = View.VISIBLE
            holder.tvEstado.text = voluntariado.estado.uppercase()
            holder.tvEstado.backgroundTintList = ColorStateList.valueOf(Color.GRAY)
            holder.tvCupos.setTextColor(Color.GRAY)
        } else if (voluntariado.cupos <= 0) {
            holder.tvEstado.visibility = View.VISIBLE
            holder.tvEstado.text = "AGOTADO"
            holder.tvEstado.backgroundTintList = ColorStateList.valueOf(Color.GRAY)
            holder.tvCupos.setTextColor(Color.RED)
        } else {
            holder.tvEstado.visibility = View.GONE
            holder.tvCupos.setTextColor(ContextCompat.getColor(context, R.color.amazonia_green))
        }

        holder.itemView.setOnClickListener {
            onItemClick(voluntariado)
        }
    }

    override fun getItemCount() = voluntariados.size

    fun updateData(newVoluntariados: List<Voluntariado>) {
        this.voluntariados = newVoluntariados
        notifyDataSetChanged()
    }
}
