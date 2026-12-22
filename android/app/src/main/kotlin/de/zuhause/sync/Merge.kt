package de.zuhause.sync

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

data class DaySteps(val day: LocalDate, val total: Long, val phone: Long, val health: Long)

/**
 * Handy und Uhr zählen dieselben Wege. Deshalb zählt je Stunde der höhere Wert, nicht die Summe:
 * Uhr getragen → Uhr, Uhr zu Hause → Handy, beides dabei → nicht doppelt.
 * Schlüssel der Maps: Beginn der Stunde.
 */
fun mergeHours(phone: Map<Instant, Long>, health: Map<Instant, Long>, zone: ZoneId): List<DaySteps> =
    (phone.keys + health.keys)
        .groupBy { it.atZone(zone).toLocalDate() }
        .map { (day, hours) ->
            DaySteps(
                day,
                total = hours.sumOf { maxOf(phone[it] ?: 0L, health[it] ?: 0L) },
                phone = hours.sumOf { phone[it] ?: 0L },
                health = hours.sumOf { health[it] ?: 0L },
            )
        }
        .sortedBy { it.day }
