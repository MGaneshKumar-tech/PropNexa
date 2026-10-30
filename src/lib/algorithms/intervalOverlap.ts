/**
 * PropNexa Interval Overlap Detection Engine
 * Implements the mathematical interval overlap algorithm:
 * Condition: StartA < EndB AND StartB < EndA
 *
 * Ensures conflict-free property visit appointments and reservation management.
 */

export interface TimeInterval {
  id?: string
  startTime: Date | string
  endTime: Date | string
}

export interface OverlapCheckResult {
  hasConflict: boolean
  conflictingInterval?: TimeInterval
  message: string
}

/**
 * Checks if two time intervals overlap.
 * Mathematical condition:
 * Interval A [StartA, EndA] and Interval B [StartB, EndB] overlap if and only if:
 * StartA < EndB AND StartB < EndA
 */
export function doIntervalsOverlap(intervalA: TimeInterval, intervalB: TimeInterval): boolean {
  const startA = new Date(intervalA.startTime).getTime()
  const endA = new Date(intervalA.endTime).getTime()
  const startB = new Date(intervalB.startTime).getTime()
  const endB = new Date(intervalB.endTime).getTime()

  if (isNaN(startA) || isNaN(endA) || isNaN(startB) || isNaN(endB)) {
    throw new Error('Invalid date provided to interval overlap detector.')
  }

  if (startA >= endA || startB >= endB) {
    throw new Error('Interval start time must be strictly before end time.')
  }

  return startA < endB && startB < endA
}

/**
 * Validates a proposed appointment against a list of existing scheduled appointments.
 */
export function checkBookingConflict(
  proposedBooking: TimeInterval,
  existingBookings: TimeInterval[]
): OverlapCheckResult {
  const propStart = new Date(proposedBooking.startTime)
  const propEnd = new Date(proposedBooking.endTime)

  if (propStart >= propEnd) {
    return {
      hasConflict: true,
      message: 'Booking start time must be strictly earlier than booking end time.',
    }
  }

  for (const existing of existingBookings) {
    // Skip checking against itself if updating
    if (proposedBooking.id && existing.id && proposedBooking.id === existing.id) {
      continue
    }

    if (doIntervalsOverlap(proposedBooking, existing)) {
      const conflictStartStr = new Date(existing.startTime).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
      const conflictEndStr = new Date(existing.endTime).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })

      return {
        hasConflict: true,
        conflictingInterval: existing,
        message: `Schedule conflict: Overlaps with an existing appointment from ${conflictStartStr} to ${conflictEndStr}.`,
      }
    }
  }

  return {
    hasConflict: false,
    message: 'Time slot is available with zero overlap conflicts.',
  }
}

export interface ThreeHourBufferResult {
  hasBufferConflict: boolean
  conflictingAppointment?: {
    id?: string
    startTime: Date | string
    propertyId?: string
  }
  timeDifferenceMinutes: number
  message: string
}

/**
 * Enforces the PropNexa Three-Hour Owner Scheduling Buffer Rule:
 * "For the same owner, two visit appointments on the same date must have at least three hours
 * between their scheduled start times."
 *
 * Buffer condition: |StartA - StartB| >= 3 hours (180 minutes / 10,800,000 ms)
 *
 * Note: This 3-hour buffer is a scheduling buffer, NOT a forced visit duration.
 * Customers are never rushed or forced to leave after a scheduled visit begins.
 */
export function checkThreeHourOwnerBuffer(
  proposedStartTime: Date | string,
  existingOwnerAppointments: Array<{
    id?: string
    startTime: Date | string
    propertyId?: string
  }>,
  proposedId?: string
): ThreeHourBufferResult {
  const propStart = new Date(proposedStartTime).getTime()
  if (isNaN(propStart)) {
    throw new Error('Invalid start time provided to three-hour buffer checker.')
  }

  const THREE_HOURS_MS = 3 * 60 * 60 * 1000 // 10,800,000 ms

  // Format to Asia/Kolkata date string YYYY-MM-DD for day comparison
  const propDateStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(propStart))

  for (const existing of existingOwnerAppointments) {
    if (proposedId && existing.id && proposedId === existing.id) {
      continue
    }

    const existStart = new Date(existing.startTime).getTime()
    if (isNaN(existStart)) continue

    const existDateStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(existStart))

    // Only compare appointments scheduled on the same calendar date
    if (propDateStr === existDateStr) {
      const diffMs = Math.abs(propStart - existStart)
      const diffMins = Math.round(diffMs / (60 * 1000))

      if (diffMs < THREE_HOURS_MS) {
        const existTimeStr = new Intl.DateTimeFormat('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }).format(new Date(existStart))

        return {
          hasBufferConflict: true,
          conflictingAppointment: existing,
          timeDifferenceMinutes: diffMins,
          message: `Three-hour buffer conflict: The owner already has an appointment scheduled at ${existTimeStr} on this date. Appointments for the same owner must have at least a 3-hour buffer between start times to ensure comfortable, unrushed property visits.`,
        }
      }
    }
  }

  return {
    hasBufferConflict: false,
    timeDifferenceMinutes: Infinity,
    message: 'Time slot satisfies the three-hour owner scheduling buffer.',
  }
}
