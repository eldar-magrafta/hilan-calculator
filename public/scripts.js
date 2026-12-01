// ============================================================================
// DOM ELEMENTS CACHE
// ============================================================================

const DOM = {
  // Forms and cards
  loginForm: document.getElementById('login-form'),
  loginCard: document.getElementById('login-card'),
  resultsCard: document.getElementById('results-card'),
  errorCard: document.getElementById('error-card'),
  loader: document.getElementById('loader'),
  
  // Error handling
  errorMessage: document.getElementById('error-message'),
  tryAgainButton: document.getElementById('try-again'),
  
  // Tables
  hoursTableBody: document.getElementById('hours-table-body'),
  totalFormatted: document.getElementById('total-formatted'),
  
  // Summary cards
  regularWorkdaysElement: document.getElementById('regular-workdays'),
  totalHoursElement: document.getElementById('total-hours'),
  dailyAverageElement: document.getElementById('daily-average'),
  dailyRequiredHoursElement: document.getElementById('daily-required-hours'),
  monthlyRequirementElement: document.getElementById('monthly-requirement'),
  remainingHoursElement: document.getElementById('remaining-hours'),
  remainingHoursTitle: document.getElementById('remaining-hours-title'),
  completionPercentageElement: document.getElementById('completion-percentage'),
  
  // Buttons
  exportCsvButton: document.getElementById('export-csv'),
  printResultsButton: document.getElementById('print-results'),
  toggleViewButton: document.getElementById('toggle-view'),
  
  // Views
  tableView: document.getElementById('table-view'),
  calendarView: document.getElementById('calendar-view'),
  calendarGrid: document.getElementById('calendar-grid'),
  calendarMonthName: document.getElementById('calendar-month-name'),

  // Month switcher
  monthSwitcher: document.getElementById('month-switcher'),
  
  // Status cards
  requiredHoursCard: document.getElementById('required-hours-card'),
  remainingHoursCard: document.getElementById('remaining-hours-card'),
  dailyRequiredHoursCard: document.getElementById('daily-required-hours-card'),
  paceCard: document.getElementById('pace-card'),
  paceTitle: document.getElementById('pace-title'),
  paceValue: document.getElementById('pace-value'),
  completionCard: document.getElementById('completion-percentage')?.parentElement
};

// ============================================================================
// CONSTANTS
// ============================================================================

const DAY_TYPES = {
  REGULAR: 'יום עבודה',
  VACATION: 'חופש'
};

// Visible badge labels for an absence day (same business meaning: non-working day)
const ABSENCE_LABELS = {
  VACATION: 'חופשה',
  SICK: 'מחלה'
};

const STATUS_CLASSES = {
  LOW: 'low-completion',
  MID: 'mid-completion',
  HIGH: 'high-completion',
  COMPLETE: 'complete-completion',
  COMPLETED: 'completed-hours',
  NEARLY_COMPLETED: 'nearly-completed-hours',
  PENDING: 'pending-hours'
};

const HEBREW_DAY_NAMES = {
  'Sunday': 'ראשון',
  'Monday': 'שני',
  'Tuesday': 'שלישי',
  'Wednesday': 'רביעי',
  'Thursday': 'חמישי',
  'Friday': 'שישי',
  'Saturday': 'שבת'
};

const HEBREW_MONTHS = [
  'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
  'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'
];

const VIEWS = {
  CALENDAR: 'calendar',
  TABLE: 'table'
};

const DIMENSIONS = {
  ACTION_BTN_HEIGHT: 26,
  CALENDAR_DAY_HEIGHT: 120,
  BADGE_HEIGHT: 22
};

// ============================================================================
// STATE MANAGEMENT
// ============================================================================

let state = {
  workingDayTypes: {},
  // Per-date badge label for absence days (date -> ABSENCE_LABELS value)
  absenceLabels: {},
  allMonthEntries: [],
  currentView: VIEWS.CALENDAR,
  // All fetched months (newest-first): [{ month, year, data }]
  months: [],
  // Index into state.months of the currently displayed month
  activeMonthIndex: 0
};

// ============================================================================
// UTILITY FUNCTIONS - DATE & TIME
// ============================================================================

/**
 * Parses a date string in DD/MM/YYYY format
 * @param {string} dateString - Date string to parse
 * @returns {number[]} Array of [day, month, year]
 */
function parseDate(dateString) {
  return dateString.split('/').map(Number);
}

/**
 * Creates a Date object from day, month, year
 * @param {number} day - Day of month
 * @param {number} month - Month (1-12)
 * @param {number} year - Year
 * @returns {Date} Date object
 */
function createDateObject(day, month, year) {
  return new Date(year, month - 1, day);
}

/**
 * Checks if a day name represents a weekend
 * @param {string} dayName - Name of the day
 * @returns {boolean} True if weekend
 */
function isWeekend(dayName) {
  return dayName === 'Friday' || dayName === 'Saturday';
}

/**
 * Checks if a day of week number represents a weekend
 * @param {number} dayOfWeek - Day of week (0-6, where 0 is Sunday)
 * @returns {boolean} True if weekend
 */
function isDayOfWeekWeekend(dayOfWeek) {
  return dayOfWeek === 5 || dayOfWeek === 6;
}

/**
 * Validates time format (HH:MM)
 * @param {string} timeString - Time string to validate
 * @returns {boolean} True if valid
 */
function isValidTimeFormat(timeString) {
  return timeString && /^\d+:\d+$/.test(timeString);
}

/**
 * Formats a date as DD/MM/YYYY
 * @param {number} day - Day
 * @param {number} month - Month
 * @param {number} year - Year
 * @returns {string} Formatted date string
 */
function formatDateString(day, month, year) {
  return `${day}/${month}/${year}`;
}

/**
 * Calculates daily average hours
 * @param {number} totalMinutes - Total minutes worked
 * @param {number} days - Number of days
 * @returns {string} Formatted average (H:MM)
 */
function calculateDailyAverage(totalMinutes, days) {
  if (!days || days === 0) return '0:00';

  const avgMinutes = Math.round(totalMinutes / days);
  const hours = Math.floor(avgMinutes / 60);
  const minutes = avgMinutes % 60;

  return `${hours}:${minutes < 10 ? '0' + minutes : minutes}`;
}

/**
 * Determines whether the currently active month is fully in the past
 * (i.e. an earlier month than the current one).
 * @returns {boolean} True if the active month is a past month
 */
function isActiveMonthInPast() {
  const active = state.months[state.activeMonthIndex];
  if (!active) return false;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  return (
    active.year < currentYear ||
    (active.year === currentYear && active.month < currentMonth)
  );
}

/**
 * Determines whether the currently active month is the current calendar month.
 * @returns {boolean} True if the active month is this month
 */
function isActiveMonthCurrent() {
  const active = state.months[state.activeMonthIndex];
  if (!active) return false;

  const now = new Date();
  return active.year === now.getFullYear() && active.month === now.getMonth() + 1;
}

/**
 * Formats a balance with a leading +/- sign, or with the words פלוס/מינוס.
 * @param {number} balanceMinutes - Signed balance in minutes (positive = surplus)
 * @param {boolean} [useWords=false] - Write "פלוס"/"מינוס" instead of "+"/"-"
 * @returns {string} Formatted Hebrew balance, e.g. "+ 3 שעות ו-15 דקות" or "פלוס 3 שעות ו-15 דקות"
 */
function formatBalance(balanceMinutes, useWords = false) {
  const absMinutes = Math.abs(balanceMinutes);
  const hours = Math.floor(absMinutes / 60);
  const minutes = absMinutes % 60;
  const formatted = formatHoursMinutes(hours, minutes);

  if (useWords) {
    // Exactly on target: no "plus" or "minus" word needed
    if (balanceMinutes === 0) return formatted;
    return `${balanceMinutes > 0 ? 'פלוס' : 'מינוס'} ${formatted}`;
  }

  const sign = balanceMinutes >= 0 ? '+' : '-';
  return `${sign} ${formatted}`;
}

/**
 * Formats hours and minutes in Hebrew
 * @param {number} hours - Number of hours
 * @param {number} minutes - Number of minutes
 * @returns {string} Formatted Hebrew string
 */
function formatHoursMinutes(hours, minutes) {
  let result = '';
  
  if (hours === 1) {
    result = 'שעה אחת';
  } else {
    result = `${hours} שעות`;
  }
  
  if (minutes > 0) {
    if (minutes === 1) {
      result += ' ודקה אחת';
    } else {
      result += ` ו-${minutes} דקות`;
    }
  }
  
  return result;
}

// ============================================================================
// UI UTILITY FUNCTIONS
// ============================================================================

/**
 * Updates element CSS classes
 * @param {HTMLElement} element - Element to update
 * @param {string[]} classesToRemove - Classes to remove
 * @param {string} classToAdd - Class to add
 */
function updateElementClass(element, classesToRemove, classToAdd) {
  if (!element) return;
  
  if (Array.isArray(classesToRemove)) {
    element.classList.remove(...classesToRemove);
  }
  
  if (classToAdd) {
    element.classList.add(classToAdd);
  }
}

/**
 * Creates an absence badge element (vacation or sick leave)
 * @param {string} [label] - Badge label (defaults to vacation)
 * @returns {HTMLElement} Badge element
 */
function createVacationBadge(label) {
  const badge = document.createElement('span');
  badge.className = 'vacation-badge';
  badge.textContent = label || ABSENCE_LABELS.VACATION;
  badge.style.opacity = '0';
  
  // Smooth transition
  setTimeout(() => {
    badge.style.opacity = '1';
  }, 10);
  
  return badge;
}

/**
 * Creates a holiday badge element
 * @param {string} holidayName - Name of the holiday
 * @returns {HTMLElement} Badge element
 */
function createHolidayBadge(holidayName) {
  const badge = document.createElement('span');
  badge.className = 'vacation-badge holiday-badge';
  badge.textContent = holidayName || 'חג';
  return badge;
}

// ============================================================================
// VIEW MANAGEMENT
// ============================================================================

/**
 * Toggles between calendar and table views
 */
function toggleView() {
  if (state.currentView === VIEWS.TABLE) {
    switchToCalendarView();
  } else {
    switchToTableView();
  }
}

/**
 * Switches to calendar view
 */
function switchToCalendarView() {
  DOM.tableView.classList.add('hidden');
  DOM.calendarView.classList.remove('hidden');
  DOM.toggleViewButton.innerHTML = '<i class="fas fa-table"></i> מעבר לתצוגת טבלה';
  state.currentView = VIEWS.CALENDAR;
  
  if (state.allMonthEntries && state.allMonthEntries.length > 0) {
    generateCalendarView();
  }
}

/**
 * Switches to table view
 */
function switchToTableView() {
  DOM.calendarView.classList.add('hidden');
  DOM.tableView.classList.remove('hidden');
  DOM.toggleViewButton.innerHTML = '<i class="fas fa-calendar-alt"></i> מעבר לתצוגת לוח שנה';
  state.currentView = VIEWS.TABLE;
  
  syncTableView();
}

/**
 * Synchronizes table view with current state
 */
function syncTableView() {
  document.querySelectorAll('.day-type-select').forEach(select => {
    const date = select.dataset.date;
    if (state.workingDayTypes[date]) {
      select.value = getDayTypeLabel(date);

      const row = select.closest('tr');
      if (row) {
        row.classList.toggle('vacation-day-row',
          state.workingDayTypes[date] === DAY_TYPES.VACATION);
      }
    }
  });
}

// ============================================================================
// DATA MANAGEMENT
// ============================================================================

/**
 * Returns the display label for a date's day type. Doubles as the value of
 * the table's day-type <select>:
 *   - work day -> "יום עבודה"
 *   - vacation -> "חופשה"   (ABSENCE_LABELS.VACATION)
 *   - sick     -> "מחלה"    (ABSENCE_LABELS.SICK)
 * @param {string} date - Date string
 * @returns {string} The day-type label
 */
function getDayTypeLabel(date) {
  if (state.workingDayTypes[date] === DAY_TYPES.VACATION) {
    return state.absenceLabels[date] || ABSENCE_LABELS.VACATION;
  }
  return DAY_TYPES.REGULAR;
}

/**
 * Routes a table day-type <select> value to the business day-type change.
 * Both absence labels map to the same non-working (vacation) business type.
 * @param {string} date - Date string
 * @param {string} value - Selected option value (label)
 */
function handleDayTypeSelectChange(date, value) {
  if (value === DAY_TYPES.REGULAR) {
    handleDayTypeChange(date, DAY_TYPES.REGULAR);
  } else {
    handleDayTypeChange(date, DAY_TYPES.VACATION, value);
  }
}

/**
 * Handles day type change (workday/vacation)
 * @param {string} date - Date string
 * @param {string} type - Day type
 * @param {string} [absenceLabel] - Badge label when marking an absence day
 */
function handleDayTypeChange(date, type, absenceLabel) {
  state.workingDayTypes[date] = type;

  // Track which absence label to show (vacation/sick); clear on workday
  if (type === DAY_TYPES.VACATION) {
    state.absenceLabels[date] = absenceLabel || ABSENCE_LABELS.VACATION;
  } else {
    delete state.absenceLabels[date];
  }

  // Delay DOM updates to avoid event conflicts
  setTimeout(() => {
    recalculateRequiredHours();
    updateCalendarDayType(date, type);
    updateTableDayType(date, type);
  }, 10);
}

/**
 * Updates calendar day type styling
 * @param {string} date - Date string
 * @param {string} type - Day type
 */
function updateCalendarDayType(date, type) {
  const calendarDay = document.querySelector(`.calendar-day[data-date="${date}"]`);
  if (!calendarDay) return;
  
  const [day, month, year] = parseDate(date);
  const dayDate = createDateObject(day, month, year);
  const dayOfWeek = dayDate.getDay();
  const isWeekendDay = isDayOfWeekWeekend(dayOfWeek);
  
  const existingBadge = calendarDay.querySelector('.vacation-badge:not(.holiday-badge)');
  const absenceLabel = state.absenceLabels[date] || ABSENCE_LABELS.VACATION;

  if (type === DAY_TYPES.VACATION) {
    calendarDay.classList.add('vacation-day');

    if (!isWeekendDay) {
      if (existingBadge) {
        // Keep the badge in sync when switching between vacation and sick
        existingBadge.textContent = absenceLabel;
      } else {
        const badge = createVacationBadge(absenceLabel);
        calendarDay.insertBefore(badge, calendarDay.firstChild);
      }
    }
  } else {
    calendarDay.classList.remove('vacation-day');
    
    if (existingBadge) {
      existingBadge.remove();
    }
  }
}

/**
 * Updates table day type
 * @param {string} date - Date string
 * @param {string} type - Day type
 */
function updateTableDayType(date, type) {
  const tableSelect = document.querySelector(`.day-type-select[data-date="${date}"]`);
  if (!tableSelect) return;

  tableSelect.value = getDayTypeLabel(date);

  const row = tableSelect.closest('tr');
  if (row) {
    row.classList.toggle('vacation-day-row', type === DAY_TYPES.VACATION);
  }
}

/**
 * Gets count of completed work days
 * @returns {number} Number of completed days
 */
function getCompletedDaysCount() {
  return state.allMonthEntries.filter(entry => 
    !entry.isFutureDay && 
    entry.time && 
    entry.time !== '---' && 
    isValidTimeFormat(entry.time)
  ).length;
}

/**
 * Parses completed hours from UI text
 * @returns {number[]} Array of [hours, minutes]
 */
function parseCompletedHoursFromText() {
  const totalHoursText = DOM.totalHoursElement.textContent;
  let completedHours = 0;
  let completedMinutes = 0;
  
  const completedMatch = totalHoursText.match(/(\d+) שעות(?: ו-?(\d+) דקות)?/);
  if (completedMatch) {
    completedHours = parseInt(completedMatch[1], 10) || 0;
    completedMinutes = parseInt(completedMatch[2], 10) || 0;
  }
  
  return [completedHours, completedMinutes];
}

/**
 * Calculates daily required hours
 * @param {number} remainingRequiredMinutes - Remaining minutes to work
 * @param {number} remainingWorkdaysCount - Remaining workdays
 * @returns {number[]} Array of [hours, minutes]
 */
function calculateDailyRequiredHours(remainingRequiredMinutes, remainingWorkdaysCount) {
  let dailyRequiredHours = 0;
  let dailyRequiredMinutes = 0;
  
  if (remainingWorkdaysCount > 0) {
    const totalDailyRequiredMinutes = Math.round(remainingRequiredMinutes / remainingWorkdaysCount);
    dailyRequiredHours = Math.floor(totalDailyRequiredMinutes / 60);
    dailyRequiredMinutes = totalDailyRequiredMinutes % 60;
  }
  
  return [dailyRequiredHours, dailyRequiredMinutes];
}

/**
 * Updates completion percentage display
 * @param {string} formattedPercentage - Formatted percentage string
 * @param {number} completionPercentage - Numeric percentage
 */
function updateCompletionPercentage(formattedPercentage, completionPercentage) {
  if (!DOM.completionPercentageElement) return;
  
  DOM.completionPercentageElement.textContent = `${formattedPercentage}%`;
  
  if (DOM.completionCard) {
    updateElementClass(
      DOM.completionCard, 
      [STATUS_CLASSES.LOW, STATUS_CLASSES.MID, STATUS_CLASSES.HIGH, STATUS_CLASSES.COMPLETE]
    );
    
    if (completionPercentage < 50) {
      DOM.completionCard.classList.add(STATUS_CLASSES.LOW);
    } else if (completionPercentage < 80) {
      DOM.completionCard.classList.add(STATUS_CLASSES.MID);
    } else if (completionPercentage < 100) {
      DOM.completionCard.classList.add(STATUS_CLASSES.HIGH);
    } else {
      DOM.completionCard.classList.add(STATUS_CLASSES.COMPLETE);
    }
  }
}

/**
 * Updates remaining hours card styling
 * @param {number} remainingRequiredMinutes - Remaining minutes
 */
function updateRemainingHoursCard(remainingRequiredMinutes) {
  if (!DOM.remainingHoursCard) return;
  
  updateElementClass(
    DOM.remainingHoursCard, 
    [STATUS_CLASSES.COMPLETED, STATUS_CLASSES.NEARLY_COMPLETED, STATUS_CLASSES.PENDING]
  );
  
  const hoursRemaining = remainingRequiredMinutes / 60;
  if (hoursRemaining <= 0) {
    DOM.remainingHoursCard.classList.add(STATUS_CLASSES.COMPLETED);
  } else if (hoursRemaining >= 5 && hoursRemaining < 10) {
    DOM.remainingHoursCard.classList.add(STATUS_CLASSES.NEARLY_COMPLETED);
  } else if (hoursRemaining >= 10) {
    DOM.remainingHoursCard.classList.add(STATUS_CLASSES.PENDING);
  }
}

/**
 * Recalculates required hours based on current state
 */
function recalculateRequiredHours() {
  if (!state.allMonthEntries || state.allMonthEntries.length === 0) return;
  
  let totalRequiredMinutes = 0;
  const minutesPerWorkday = 9 * 60;
  const minutesPerThursday = 8.5 * 60;
  let regularWorkdaysCount = 0;
  let remainingWorkdaysCount = 0;
  let requiredUntilTodayMinutes = 0; // required hours from the 1st up to and including yesterday (today is still in progress)
  const currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  const completedDays = getCompletedDaysCount();
  
  // Calculate required hours for each day
  state.allMonthEntries.forEach(entry => {
    const dayType = state.workingDayTypes[entry.date] || 
                   (isWeekend(entry.day) || entry.isHoliday ? DAY_TYPES.VACATION : DAY_TYPES.REGULAR);
    
    if (dayType === DAY_TYPES.REGULAR) {
      const [day, month, year] = parseDate(entry.date);
      const entryDate = createDateObject(day, month, year);
      const dayOfWeek = entryDate.getDay();
      
      regularWorkdaysCount++;
      
      if (entryDate >= currentDate) {
        remainingWorkdaysCount++;
      }
      
      const dayMinutes = dayOfWeek === 4 ? minutesPerThursday : minutesPerWorkday; // Thursday is shorter
      totalRequiredMinutes += dayMinutes;

      if (entryDate < currentDate) {
        requiredUntilTodayMinutes += dayMinutes;
      }
    }
  });
  
  // Update workdays count
  DOM.regularWorkdaysElement.textContent = `${regularWorkdaysCount} / ${completedDays}`;
  
  // Calculate hours and minutes
  const totalRequiredHours = Math.floor(totalRequiredMinutes / 60);
  const totalRequiredRemainingMinutes = totalRequiredMinutes % 60;
  
  const [completedHours, completedMinutes] = parseCompletedHoursFromText();
  const totalCompletedMinutes = (completedHours * 60) + completedMinutes;
  
  const remainingRequiredMinutes = Math.max(0, totalRequiredMinutes - totalCompletedMinutes);
  const remainingHours = Math.floor(remainingRequiredMinutes / 60);
  const remainingMinutes = remainingRequiredMinutes % 60;
  
  const [dailyRequiredHours, dailyRequiredMinutes] = calculateDailyRequiredHours(
    remainingRequiredMinutes, 
    remainingWorkdaysCount
  );
  
  // Calculate completion percentage
  const safeRequiredMinutes = Math.max(1, totalRequiredMinutes);
  const completionPercentage = (totalCompletedMinutes / safeRequiredMinutes) * 100;
  const formattedPercentage = completionPercentage.toFixed(1);
  
  // Update UI
  DOM.monthlyRequirementElement.textContent = `${totalRequiredHours} שעות ${totalRequiredRemainingMinutes > 0 ? `${totalRequiredRemainingMinutes} דקות` : ''}`;

  const isPastMonth = isActiveMonthInPast();
  applyPastMonthAdjustments(isPastMonth);

  const balanceMinutes = totalCompletedMinutes - totalRequiredMinutes;

  if (isPastMonth) {
    // For a completed month, show the end-of-month balance in words (פלוס surplus / מינוס deficit)
    DOM.remainingHoursElement.textContent = formatBalance(balanceMinutes, true);
    updateBalanceCard(balanceMinutes);
  } else if (balanceMinutes > 0) {
    // Current month, requirement already surpassed: nothing left to do, so hide the card
    // (the "balance since start of month" card already shows the surplus)
    if (DOM.remainingHoursCard) DOM.remainingHoursCard.classList.add('hidden');
  } else {
    DOM.remainingHoursElement.textContent = `${remainingHours} שעות ${remainingMinutes > 0 ? `${remainingMinutes} דקות` : ''}`;
    updateRemainingHoursCard(remainingRequiredMinutes);
  }

  const formattedDailyMinutes = dailyRequiredMinutes < 10 ? `0${dailyRequiredMinutes}` : dailyRequiredMinutes;
  DOM.dailyRequiredHoursElement.textContent = `${dailyRequiredHours}:${formattedDailyMinutes}`;

  updateCompletionPercentage(formattedPercentage, completionPercentage);
  updatePaceCard(totalCompletedMinutes - requiredUntilTodayMinutes);
}

/**
 * Shows how far ahead/behind the user is relative to today (current month only).
 * @param {number} paceMinutes - Done minus required-until-today (negative = behind)
 */
function updatePaceCard(paceMinutes) {
  if (!DOM.paceCard) return;

  const show = isActiveMonthCurrent();
  DOM.paceCard.classList.toggle('hidden', !show);
  if (!show) return;

  DOM.paceValue.textContent = formatBalance(paceMinutes, true);

  updateElementClass(
    DOM.paceCard,
    [STATUS_CLASSES.COMPLETED, STATUS_CLASSES.NEARLY_COMPLETED, STATUS_CLASSES.PENDING]
  );
  DOM.paceCard.classList.add(paceMinutes < 0 ? STATUS_CLASSES.PENDING : STATUS_CLASSES.COMPLETED);
}

/**
 * Toggles the summary cards between current-month and past-month modes.
 * Past month: hide the "avg hours remaining per day" card and relabel the
 * remaining card to an end-of-month balance. Otherwise restore defaults.
 * @param {boolean} isPastMonth - Whether the active month is in the past
 */
function applyPastMonthAdjustments(isPastMonth) {
  // Reset: the remaining-hours card may have been hidden on a previous render
  if (DOM.remainingHoursCard) {
    DOM.remainingHoursCard.classList.remove('hidden');
  }
  if (DOM.dailyRequiredHoursCard) {
    DOM.dailyRequiredHoursCard.classList.toggle('hidden', isPastMonth);
  }
  if (DOM.remainingHoursTitle) {
    DOM.remainingHoursTitle.textContent = isPastMonth
      ? 'מאזן שעות בסוף החודש'
      : 'שעות שנותרו לביצוע';
  }
}

/**
 * Applies balance-based styling to the remaining-hours card.
 * @param {number} balanceMinutes - Signed balance in minutes (positive = surplus)
 */
function updateBalanceCard(balanceMinutes) {
  if (!DOM.remainingHoursCard) return;

  updateElementClass(
    DOM.remainingHoursCard,
    [STATUS_CLASSES.COMPLETED, STATUS_CLASSES.NEARLY_COMPLETED, STATUS_CLASSES.PENDING]
  );

  // Surplus (or exactly met) reads as completed; deficit reads as pending
  DOM.remainingHoursCard.classList.add(
    balanceMinutes >= 0 ? STATUS_CLASSES.COMPLETED : STATUS_CLASSES.PENDING
  );
}

/**
 * Initializes day types for all month entries
 */
function initializeDayTypes() {
  state.allMonthEntries.forEach(entry => {
    if (!state.workingDayTypes[entry.date]) {
      if (isWeekend(entry.day) || entry.isHoliday) {
        state.workingDayTypes[entry.date] = DAY_TYPES.VACATION;
      } else {
        state.workingDayTypes[entry.date] = DAY_TYPES.REGULAR;
      }
    }
  });
}

/**
 * Counts regular workdays
 * @returns {number} Count of regular workdays
 */
function countRegularWorkdays() {
  let count = 0;
  state.allMonthEntries.forEach(entry => {
    if (!isWeekend(entry.day) && !entry.isHoliday && !entry.holidayName && 
        state.workingDayTypes[entry.date] === DAY_TYPES.REGULAR) {
      count++;
    }
  });
  return count;
}

// ============================================================================
// CALENDAR VIEW GENERATION
// ============================================================================

/**
 * Adds action buttons to calendar day
 * @param {HTMLElement} dayCell - Day cell element
 * @param {string} dateString - Date string
 */
function addDayActionButtons(dayCell, dateString) {
  const dayActions = document.createElement('div');
  dayActions.className = 'day-actions';

  const vacationBtn = document.createElement('button');
  vacationBtn.className = 'action-btn vacation-btn';
  vacationBtn.innerHTML = '<i class="fas fa-umbrella-beach"></i> סמן כחופשה';
  vacationBtn.setAttribute('data-date', dateString);
  vacationBtn.addEventListener('click', () => {
    handleDayTypeChange(dateString, DAY_TYPES.VACATION, ABSENCE_LABELS.VACATION);
  });

  const sickBtn = document.createElement('button');
  sickBtn.className = 'action-btn sick-btn';
  sickBtn.innerHTML = '<i class="fa-solid fa-stethoscope"></i> סמן כמחלה';
  sickBtn.setAttribute('data-date', dateString);
  sickBtn.addEventListener('click', () => {
    handleDayTypeChange(dateString, DAY_TYPES.VACATION, ABSENCE_LABELS.SICK);
  });

  const workdayBtn = document.createElement('button');
  workdayBtn.className = 'action-btn workday-btn';
  workdayBtn.innerHTML = '<i class="fas fa-briefcase"></i> סמן כיום עבודה';
  workdayBtn.setAttribute('data-date', dateString);
  workdayBtn.addEventListener('click', () => {
    handleDayTypeChange(dateString, DAY_TYPES.REGULAR);
  });

  dayActions.appendChild(vacationBtn);
  dayActions.appendChild(sickBtn);
  dayActions.appendChild(workdayBtn);
  dayCell.appendChild(dayActions);
}

/**
 * Creates a calendar day cell
 * @param {number} dayOfMonth - Day of the month
 * @param {number} month - Month
 * @param {number} year - Year
 * @param {Object} entriesByDay - Map of entries by day
 * @param {Date} currentDate - Current date
 */
function createCalendarDay(dayOfMonth, month, year, entriesByDay, currentDate) {
  const dayCell = document.createElement('div');
  const dayDate = createDateObject(dayOfMonth, month, year);
  const dayOfWeek = dayDate.getDay();
  const isWeekendDay = isDayOfWeekWeekend(dayOfWeek);
  const isFutureDay = dayDate > currentDate;
  const isPastDay = dayDate < currentDate;
  const isCurrentDay = dayDate.toDateString() === currentDate.toDateString();
  const dateString = formatDateString(dayOfMonth, month, year);
  
  // Build CSS classes
  let dayClasses = 'calendar-day';
  if (isWeekendDay) dayClasses += ' weekend';
  if (isFutureDay) dayClasses += ' future-day';
  if (isPastDay) dayClasses += ' past-day';
  if (isCurrentDay) dayClasses += ' current-day';
  
  dayCell.className = dayClasses;
  dayCell.setAttribute('data-date', dateString);
  
  const entry = entriesByDay[dayOfMonth];
  const isHoliday = entry && entry.isHoliday;
  const holidayName = entry && entry.holidayName;
  
  // Determine day type
  const dayType = state.workingDayTypes[dateString] || 
                (isWeekendDay || isHoliday ? DAY_TYPES.VACATION : DAY_TYPES.REGULAR);
  
  state.workingDayTypes[dateString] = dayType;
  
  if (dayType === DAY_TYPES.VACATION) {
    dayCell.classList.add('vacation-day');
  }
  
  // Add day number
  const dayNumber = document.createElement('div');
  dayNumber.className = 'day-number';
  dayNumber.textContent = dayOfMonth;
  dayCell.appendChild(dayNumber);
  
  // Add badges
  if (holidayName) {
    dayCell.appendChild(createHolidayBadge(holidayName));
  } else if (dayType === DAY_TYPES.VACATION && !isWeekendDay) {
    dayCell.appendChild(createVacationBadge(state.absenceLabels[dateString]));
  }
  
  // Add work hours
  if (entry && entry.time && isValidTimeFormat(entry.time)) {
    const dayHours = document.createElement('div');
    dayHours.className = 'day-hours';
    dayHours.textContent = entry.time;
    dayCell.appendChild(dayHours);
  }
  
  // Add holiday name if not already shown in badge
  if (entry && entry.holidayName && !dayCell.querySelector('.holiday-badge')) {
    const holidayNameEl = document.createElement('div');
    holidayNameEl.className = 'holiday-name';
    holidayNameEl.textContent = entry.holidayName;
    dayCell.appendChild(holidayNameEl);
  }
  
  // Add spacer
  const spacer = document.createElement('div');
  spacer.style.flexGrow = '1';
  dayCell.appendChild(spacer);
  
  // Add action buttons for non-weekend days
  if (!isWeekendDay) {
    addDayActionButtons(dayCell, dateString);
  }
  
  DOM.calendarGrid.appendChild(dayCell);
}

/**
 * Generates the calendar view
 */
function generateCalendarView() {
  DOM.calendarGrid.innerHTML = '';
  
  if (!state.allMonthEntries || state.allMonthEntries.length === 0) return;
  
  const [day, month, year] = parseDate(state.allMonthEntries[0].date);
  
  DOM.calendarMonthName.textContent = `${HEBREW_MONTHS[month-1]} ${year}`;
  
  const firstDayOfMonth = createDateObject(1, month, year);
  const startingDayOfWeek = firstDayOfMonth.getDay();
  const lastDayOfMonth = new Date(year, month, 0).getDate();
  
  const currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  // Create entries map
  const entriesByDay = {};
  state.allMonthEntries.forEach(entry => {
    const [entryDay] = parseDate(entry.date);
    entriesByDay[entryDay] = entry;
  });
  
  // Add empty cells for days before month starts
  for (let i = 0; i < startingDayOfWeek; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.className = 'calendar-day empty';
    DOM.calendarGrid.appendChild(emptyCell);
  }
  
  // Add cells for each day of the month
  for (let dayOfMonth = 1; dayOfMonth <= lastDayOfMonth; dayOfMonth++) {
    createCalendarDay(dayOfMonth, month, year, entriesByDay, currentDate);
  }
}

// ============================================================================
// TABLE VIEW GENERATION
// ============================================================================

/**
 * Creates a table row for an entry
 * @param {Object} entry - Time entry object
 * @param {Date} currentDate - Current date
 */
function createTableRow(entry, currentDate) {
  const row = document.createElement('tr');
  
  const weekendClass = isWeekend(entry.day) ? 'weekend-day' : '';
  const isEntryWeekend = isWeekend(entry.day);
  
  const [day, month, year] = parseDate(entry.date);
  const entryDate = createDateObject(day, month, year);
  const isFutureDay = entryDate > currentDate;
  const isPastDay = entryDate < currentDate;
  
  // Format time
  let hebrewHoursMinutes = '---';
  if (isValidTimeFormat(entry.time)) {
    const [hours, minutes] = entry.time.split(':').map(Number);
    hebrewHoursMinutes = formatHoursMinutes(hours, minutes);
  }
  
  const hebrewDate = `${day}/${month}/${year}`;
  const hebrewDay = HEBREW_DAY_NAMES[entry.day] || entry.day;
  
  // Build day type selector
  let dayTypeHTML = '';
  if (isEntryWeekend) {
    state.workingDayTypes[entry.date] = DAY_TYPES.VACATION;
  } else {
    const selectedLabel = getDayTypeLabel(entry.date);
    dayTypeHTML = `
      <select class="day-type-select" data-date="${entry.date}">
        <option value="${DAY_TYPES.REGULAR}" ${selectedLabel === DAY_TYPES.REGULAR ? 'selected' : ''}>${DAY_TYPES.REGULAR}</option>
        <option value="${ABSENCE_LABELS.VACATION}" ${selectedLabel === ABSENCE_LABELS.VACATION ? 'selected' : ''}>${ABSENCE_LABELS.VACATION}</option>
        <option value="${ABSENCE_LABELS.SICK}" ${selectedLabel === ABSENCE_LABELS.SICK ? 'selected' : ''}>${ABSENCE_LABELS.SICK}</option>
      </select>
    `;
  }
  
  // Build row classes
  let rowClasses = [];
  if (isFutureDay) rowClasses.push('future-day');
  if (isPastDay) rowClasses.push('past-day-row');
  if (entryDate.toDateString() === currentDate.toDateString()) rowClasses.push('current-day-row');
  if (state.workingDayTypes[entry.date] === DAY_TYPES.VACATION || entry.isHoliday || entry.holidayName) {
    rowClasses.push('vacation-day-row');
  }
  
  row.className = rowClasses.join(' ');
  row.innerHTML = `
    <td>${hebrewDate}</td>
    <td class="${weekendClass}">${hebrewDay}</td>
    <td>${hebrewHoursMinutes}</td>
    <td>${entry.holidayName || '---'}</td>
    <td>${dayTypeHTML}</td>
  `;
  
  DOM.hoursTableBody.appendChild(row);
}

/**
 * Displays all table rows
 */
function displayTableRows() {
  const currentDate = new Date();
  currentDate.setHours(0, 0, 0, 0);
  
  state.allMonthEntries.forEach(entry => {
    createTableRow(entry, currentDate);
  });
  
  addDayTypeSelectListeners();
}

/**
 * Adds event listeners to day type selectors
 */
function addDayTypeSelectListeners() {
  document.querySelectorAll('.day-type-select').forEach(select => {
    select.addEventListener('change', function() {
      const date = this.dataset.date;
      handleDayTypeSelectChange(date, this.value);
    });
  });
}

// ============================================================================
// DATA DISPLAY
// ============================================================================

/**
 * Updates summary information
 * @param {Object} result - Calculation result
 */
function updateSummaryInfo(result) {
  const completedDays = getCompletedDaysCount();
  const regularWorkdaysCount = countRegularWorkdays();
  
  DOM.regularWorkdaysElement.textContent = `${regularWorkdaysCount} / ${completedDays}`;
  
  const hebrewFormatted = formatHoursMinutes(result.totalHours, result.remainingMinutes);
  DOM.totalFormatted.textContent = hebrewFormatted;
  DOM.totalHoursElement.textContent = hebrewFormatted;
  
  DOM.dailyAverageElement.textContent = calculateDailyAverage(result.totalMinutes, completedDays);
  
  if (result.monthlyRequirement) {
    DOM.monthlyRequirementElement.textContent = result.monthlyRequirement.totalRequiredFormatted;
    DOM.remainingHoursElement.textContent = result.monthlyRequirement.remainingFormatted;
  }
  
  recalculateRequiredHours();
}

/**
 * Displays work hours data for a single month
 * @param {Object} result - Work hours calculation result
 */
function displayWorkHours(result) {
  DOM.hoursTableBody.innerHTML = '';

  state.allMonthEntries = result.entries;

  initializeDayTypes();
  displayTableRows();
  updateSummaryInfo(result);

  if (state.currentView === VIEWS.CALENDAR) {
    generateCalendarView();
  }
}

// ============================================================================
// MONTH SWITCHER
// ============================================================================

/**
 * Builds a Hebrew label for a fetched month
 * @param {Object} monthInfo - { month, year }
 * @returns {string} Label such as "מאי 2026"
 */
function formatMonthLabel(monthInfo) {
  const name = HEBREW_MONTHS[monthInfo.month - 1] || `חודש ${monthInfo.month}`;
  return `${name} ${monthInfo.year}`;
}

/**
 * Renders the month switcher buttons
 */
function renderMonthSwitcher() {
  if (!DOM.monthSwitcher) return;

  DOM.monthSwitcher.innerHTML = '';

  // Hide the switcher entirely when there is only one month
  if (!state.months || state.months.length <= 1) {
    DOM.monthSwitcher.classList.add('hidden');
    return;
  }

  DOM.monthSwitcher.classList.remove('hidden');

  state.months.forEach((monthInfo, index) => {
    const button = document.createElement('button');
    button.className = 'month-switcher-btn';
    if (index === state.activeMonthIndex) {
      button.classList.add('active');
    }
    button.textContent = formatMonthLabel(monthInfo);
    button.addEventListener('click', () => switchToMonth(index));
    DOM.monthSwitcher.appendChild(button);
  });
}

/**
 * Switches the displayed data to a different fetched month
 * @param {number} index - Index into state.months
 */
function switchToMonth(index) {
  if (index < 0 || index >= state.months.length || index === state.activeMonthIndex) {
    return;
  }

  state.activeMonthIndex = index;
  displayWorkHours(state.months[index].data);
  renderMonthSwitcher();
}

/**
 * Loads all fetched months and displays the most recent one
 * @param {Array} months - Array of { month, year, data }
 */
function loadMonths(months) {
  state.months = Array.isArray(months) && months.length ? months : [];
  state.activeMonthIndex = 0;

  renderMonthSwitcher();

  if (state.months.length > 0) {
    displayWorkHours(state.months[0].data);
  }
}

// ============================================================================
// EXPORT & PRINT
// ============================================================================

/**
 * Exports data to CSV file
 */
function exportToCsv() {
  let csvContent = "תאריך,יום,שעות,חג,סוג\n";
  
  Array.from(DOM.hoursTableBody.querySelectorAll('tr')).forEach(row => {
    const cells = row.querySelectorAll('td');
    const dayTypeSelect = row.querySelector('.day-type-select');
    // Prefer the select value (work / חופשה / מחלה); weekend rows have no
    // select, so fall back to the stored label for that date.
    const date = cells[0].textContent;
    const dayType = dayTypeSelect ? dayTypeSelect.value : getDayTypeLabel(date);

    const rowData = [
      `"${cells[0].textContent}"`,
      `"${cells[1].textContent}"`,
      `"${cells[2].textContent}"`,
      `"${cells[3].textContent}"`,
      `"${dayType}"`
    ];
    
    csvContent += rowData.join(',') + "\n";
  });
  
  csvContent += `"סה״כ",,"${DOM.totalFormatted.textContent}",""\n`;
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'שעות_חילן.csv');
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Prints the results
 */
function printResults() {
  window.print();
}

// ============================================================================
// UI STATE MANAGEMENT
// ============================================================================

/**
 * Shows loading state
 */
function showLoading() {
  DOM.loginCard.classList.add('hidden');
  DOM.resultsCard.classList.add('hidden');
  DOM.errorCard.classList.add('hidden');
  DOM.loader.classList.remove('hidden');
}

/**
 * Shows error state
 * @param {string} message - Error message
 */
function showError(message) {
  DOM.loginCard.classList.add('hidden');
  DOM.resultsCard.classList.add('hidden');
  DOM.loader.classList.add('hidden');
  
  // Localize common error messages
  if (message.includes('Login failed')) {
    message = 'ההתחברות נכשלה. אנא בדוק את פרטי ההתחברות שלך.';
  } else if (message.includes('No time entries found')) {
    message = 'לא נמצאו רשומות זמן בחודש הנוכחי.';
  } else if (message.includes('Failed to fetch')) {
    message = 'אין חיבור לשרת. אנא בדוק את החיבור לאינטרנט ונסה שוב.';
  }
  
  DOM.errorMessage.textContent = message;
  DOM.errorCard.classList.remove('hidden');
}

/**
 * Shows results state
 */
function showResults() {
  DOM.loginCard.classList.add('hidden');
  DOM.errorCard.classList.add('hidden');
  DOM.loader.classList.add('hidden');
  DOM.resultsCard.classList.remove('hidden');
  
  // Default to calendar view
  DOM.tableView.classList.add('hidden');
  DOM.calendarView.classList.remove('hidden');
  DOM.toggleViewButton.innerHTML = '<i class="fas fa-table"></i> מעבר לתצוגת טבלה';
  state.currentView = VIEWS.CALENDAR;
  
  if (state.allMonthEntries && state.allMonthEntries.length > 0) {
    generateCalendarView();
  }
}

/**
 * Resets to login form
 */
function resetForm() {
  DOM.errorCard.classList.add('hidden');
  DOM.resultsCard.classList.add('hidden');
  DOM.loader.classList.add('hidden');
  DOM.loginCard.classList.remove('hidden');
}

// ============================================================================
// TWO-STEP (SMS) VERIFICATION
// ============================================================================

const TRUSTED_COOKIES_KEY = 'hilanTrustedCookies';
let pendingVerificationMethod = null; // set when Hilan asked for a code
let pendingLoginCookies = null;       // session cookies from step 1, must go back with the code

/**
 * Shows the login form again with the verification-code box visible
 */
function showVerificationStep(message, verificationMethod) {
  // Keep the method from the first round (a retry reply may report a different one)
  if (pendingVerificationMethod === null) pendingVerificationMethod = verificationMethod || 0;
  document.getElementById('verification-message').textContent = message || '';
  const codeInput = document.getElementById('verificationCode');
  codeInput.value = '';
  codeInput.required = true;
  document.getElementById('verification-group').classList.remove('hidden');
  resetForm();
  codeInput.focus();
}

/**
 * Hides the verification-code box (after success)
 */
function hideVerificationStep() {
  pendingVerificationMethod = null;
  pendingLoginCookies = null;
  const codeInput = document.getElementById('verificationCode');
  codeInput.value = '';
  codeInput.required = false;
  document.getElementById('verification-group').classList.add('hidden');
}

// ============================================================================
// API COMMUNICATION
// ============================================================================

/**
 * Fetches Hilan data from server
 * @param {Object} credentials - Login credentials
 */
async function fetchHilanData(credentials) {
  try {
    showLoading();
    
    credentials.isEn = false;

    // Cookies from the last successful login - lets Hilan recognize this "saved browser"
    const trustedCookies = localStorage.getItem(TRUSTED_COOKIES_KEY);
    if (trustedCookies) credentials.trustedCookies = trustedCookies;

    const response = await fetch('/api/hilan-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials)
    });

    const data = await response.json();

    // Hilan sent an SMS code - show the code box and let the user submit again
    if (data.needsVerification) {
      // Keep the step-1 session cookies only if this is the first round;
      // a wrong code keeps the original session so the same SMS stays valid
      if (!credentials.verificationCode || !pendingLoginCookies) {
        pendingLoginCookies = data.loginCookies || null;
      }
      showVerificationStep(data.error, data.verificationMethod);
      return;
    }

    if (!response.ok || !data.success) {
      throw new Error(data.error || 'נכשל לקבל נתונים מחילן');
    }

    if (data.trustedCookies) {
      localStorage.setItem(TRUSTED_COOKIES_KEY, data.trustedCookies);
    }
    hideVerificationStep();

    // Reset per-day overrides for a fresh fetch
    state.workingDayTypes = {};
    state.absenceLabels = {};

    if (Array.isArray(data.months) && data.months.length) {
      loadMonths(data.months);
    } else {
      // Backward compatibility: single-month response
      loadMonths([{ data: data.data }]);
    }

    showResults();
    
  } catch (error) {
    console.error('Error:', error);
    showError(error.message || 'אירעה שגיאה לא ידועה');
  }
}

// ============================================================================
// EVENT LISTENERS
// ============================================================================

/**
 * Initializes all event listeners
 */
function initEventListeners() {
  // Login form submission
  DOM.loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    
    const credentials = {
      orgId: document.getElementById('orgId').value,
      username: document.getElementById('username').value,
      password: document.getElementById('password').value,
      isEn: false
    };

    if (pendingVerificationMethod !== null) {
      credentials.verificationCode = document.getElementById('verificationCode').value;
      credentials.verificationMethod = pendingVerificationMethod;
      if (pendingLoginCookies) credentials.loginCookies = pendingLoginCookies;
    }

    fetchHilanData(credentials);
  });
  
  // Button clicks
  DOM.tryAgainButton.addEventListener('click', resetForm);
  DOM.exportCsvButton.addEventListener('click', exportToCsv);
  DOM.printResultsButton.addEventListener('click', printResults);
  DOM.toggleViewButton.addEventListener('click', toggleView);
}

// ============================================================================
// INITIALIZATION
// ============================================================================

initEventListeners();
