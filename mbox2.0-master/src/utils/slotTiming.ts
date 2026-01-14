/**
 * Slot timing utilities for Indian Standard Time (IST)
 * Slots are available at 11:45 AM IST:
 * - Slot 1: 11:45 - 11:50 (5 minutes) - Fixed time window
 * - Slot 2: After Slot 1 ends - Open until all slots are sold (no time limit, closes when sold out)
 */

export interface SlotStatus {
  isSlotTime: boolean;
  activeSlot: number | null; // 1 or 2
  timeRemaining: number; // in milliseconds
  daysRemaining: number;
  hoursRemaining: number;
  minutesRemaining: number;
  secondsRemaining: number;
  slotStatus: "waiting" | "slot1" | "slot2" | "ended";
}

// Interface for global account data to check available slots
export interface GlobalDataForSlots {
  baseSlotSize: number;
  soldInCycle: number;
}

// Convert IST to UTC (IST is UTC+5:30)
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

// Get current time in IST
export const getCurrentIST = (): Date => {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60 * 1000;
  return new Date(utc + IST_OFFSET_MS);
};

// Get today's slot start time (11:45 AM IST)
export const getTodaySlotStartTime = (): Date => {
  const ist = getCurrentIST();
  const slotStart = new Date(ist);
  slotStart.setHours(11, 45, 0, 0); // 11:45 AM

  // If it's past 11:50 AM IST, check if we should get tomorrow's slot
  // But Slot 2 can continue if slots are available, so we only move to next day
  // if it's clearly the next calendar day
  if (ist.getHours() >= 12 || (ist.getHours() === 11 && ist.getMinutes() >= 50)) {
    // If it's past midnight of next day, get tomorrow's slot
    const tomorrow = new Date(ist);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    if (ist.getTime() >= tomorrow.getTime()) {
      slotStart.setDate(slotStart.getDate() + 1);
    }
  }

  return slotStart;
};

// Get next day's slot start time (11:45 AM IST tomorrow)
export const getNextDaySlotStartTime = (): Date => {
  const ist = getCurrentIST();
  const nextDaySlotStart = new Date(ist);
  nextDaySlotStart.setDate(nextDaySlotStart.getDate() + 1);
  nextDaySlotStart.setHours(11, 45, 0, 0); // 11:45 AM tomorrow
  return nextDaySlotStart;
};

// Get slot status
// Slot 1: Fixed 5-minute window (11:45-11:50 AM)
// Slot 2: Opens after Slot 1 ends, remains open as long as slots are available
export const getSlotStatus = (
  globalData?: GlobalDataForSlots | null
): SlotStatus => {
  const now = getCurrentIST();
  const slotStart = getTodaySlotStartTime();

  // Calculate time until slot starts
  const timeUntilSlot = slotStart.getTime() - now.getTime();

  // Check if slots are available
  const hasAvailableSlots =
    globalData &&
    globalData.baseSlotSize > 0 &&
    globalData.soldInCycle < globalData.baseSlotSize;

  // If slot hasn't started yet
  if (timeUntilSlot > 0) {
    const days = Math.floor(timeUntilSlot / (24 * 60 * 60 * 1000));
    const hours = Math.floor(
      (timeUntilSlot % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)
    );
    const minutes = Math.floor((timeUntilSlot % (60 * 60 * 1000)) / 60000);
    const seconds = Math.floor((timeUntilSlot % 60000) / 1000);

    return {
      isSlotTime: false,
      activeSlot: null,
      timeRemaining: timeUntilSlot,
      daysRemaining: days,
      hoursRemaining: hours,
      minutesRemaining: minutes,
      secondsRemaining: seconds,
      slotStatus: "waiting",
    };
  }

  // Slot has started, check which slot is active
  const slot1End = new Date(slotStart);
  slot1End.setMinutes(slot1End.getMinutes() + 5); // 11:50 AM

  if (now < slot1End) {
    // Slot 1 is active (11:45 - 11:50 AM)
    const remaining = slot1End.getTime() - now.getTime();
    const days = Math.floor(remaining / (24 * 60 * 60 * 1000));
    const hours = Math.floor(
      (remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000)
    );
    const minutes = Math.floor((remaining % (60 * 60 * 1000)) / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return {
      isSlotTime: true,
      activeSlot: 1,
      timeRemaining: remaining,
      daysRemaining: days,
      hoursRemaining: hours,
      minutesRemaining: minutes,
      secondsRemaining: seconds,
      slotStatus: "slot1",
    };
  } else if (hasAvailableSlots) {
    // Slot 2 is active (after Slot 1 ends, as long as slots are available)
    // No time limit - remains open until slots are sold out
    return {
      isSlotTime: true,
      activeSlot: 2,
      timeRemaining: Infinity, // No time limit for Slot 2
      daysRemaining: 0,
      hoursRemaining: 0,
      minutesRemaining: 0,
      secondsRemaining: 0,
      slotStatus: "slot2",
    };
  } else {
    // All slots sold out or ended
    return {
      isSlotTime: false,
      activeSlot: null,
      timeRemaining: 0,
      daysRemaining: 0,
      hoursRemaining: 0,
      minutesRemaining: 0,
      secondsRemaining: 0,
      slotStatus: "ended",
    };
  }
};

// Get slot display info
// Get countdown to a specific slot's start time
export const getSlotStartCountdown = (
  slotNumber: number
): {
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  hasStarted: boolean;
  slotTime: string;
} => {
  const now = getCurrentIST();
  const slotStart = getTodaySlotStartTime();

  // Calculate slot start times
  // Slot 1: 11:45, Slot 2: Starts after Slot 1 ends (11:50)
  const slotStartTime = new Date(slotStart);
  if (slotNumber === 1) {
    slotStartTime.setMinutes(slotStart.getMinutes());
  } else {
    slotStartTime.setMinutes(slotStart.getMinutes() + 5); // Slot 2 starts at 11:50
  }

  const slotTimeStr = `${slotStartTime.getHours()}:${String(
    slotStartTime.getMinutes()
  ).padStart(2, "0")} IST`;

  const timeDiff = slotStartTime.getTime() - now.getTime();

  if (timeDiff <= 0) {
    return {
      hours: 0,
      minutes: 0,
      seconds: 0,
      totalMs: 0,
      hasStarted: true,
      slotTime: slotTimeStr,
    };
  }

  const hours = Math.floor(timeDiff / (60 * 60 * 1000));
  const minutes = Math.floor((timeDiff % (60 * 60 * 1000)) / 60000);
  const seconds = Math.floor((timeDiff % 60000) / 1000);

  return {
    hours,
    minutes,
    seconds,
    totalMs: timeDiff,
    hasStarted: false,
    slotTime: slotTimeStr,
  };
};

export const getSlotDisplayInfo = (
  slotNumber: number,
  slotStatus: SlotStatus,
  globalData?: GlobalDataForSlots | null
) => {
  if (slotStatus.slotStatus === "waiting") {
    return {
      available: false,
      label: `Slot ${slotNumber}`,
      timeRemaining: null,
    };
  }

  if (slotStatus.slotStatus === "ended") {
    return {
      available: false,
      label: `Slot ${slotNumber}`,
      timeRemaining: null,
    };
  }

  // Calculate time remaining for each slot
  const now = getCurrentIST();
  const slotStart = getTodaySlotStartTime();

  const slot1End = new Date(slotStart);
  slot1End.setMinutes(slot1End.getMinutes() + 5); // 11:50 AM

  // Check if slots are available (for Slot 2)
  const hasAvailableSlots =
    globalData &&
    globalData.baseSlotSize > 0 &&
    globalData.soldInCycle < globalData.baseSlotSize;

  let timeRemaining: number | null = null;
  let available = false;

  switch (slotNumber) {
    case 1:
      if (now >= slotStart && now < slot1End) {
        available = true;
        timeRemaining = slot1End.getTime() - now.getTime();
      } else if (now < slotStart) {
        timeRemaining = slotStart.getTime() - now.getTime();
      }
      break;
    case 2:
      // Slot 2 is available after Slot 1 ends AND as long as slots are available
      if (now >= slot1End && hasAvailableSlots) {
        available = true;
        timeRemaining = null; // No time limit for Slot 2
      } else if (now >= slotStart && now < slot1End) {
        // Slot 1 is active, show countdown to Slot 2 (but only if slots will be available)
        if (hasAvailableSlots) {
          timeRemaining = slot1End.getTime() - now.getTime();
        }
      } else if (now < slotStart && hasAvailableSlots) {
        // Before Slot 1 starts, show countdown to Slot 1 start
        timeRemaining = slotStart.getTime() - now.getTime();
      }
      // If no available slots, Slot 2 is not available
      break;
    default:
      // Only slots 1 and 2 exist
      break;
  }

  return {
    available,
    label: `Slot ${slotNumber}`,
    timeRemaining: timeRemaining !== null && timeRemaining !== Infinity ? Math.max(0, timeRemaining) : null,
  };
};
