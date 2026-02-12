// utils/dateResolver.js

// Маппинг русских месяцев в номер месяца (0–11)
const RUS_MONTHS = {
    января: 0,
    февраля: 1,
    марта: 2,
    апреля: 3,
    мая: 4,
    июня: 5,
    июля: 6,
    августа: 7,
    сентября: 8,
    октября: 9,
    ноября: 10,
    декабря: 11,
  };
  
  // Обрезаем время до начала дня (МСК по умолчанию берём как локальное время)
  function startOfDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }
  
  // Конец дня
  function endOfDay(date) {
    const d = new Date(date);
    d.setHours(23, 59, 59, 999);
    return d;
  }
  
  // Перевод в unix‑секунды
  function toUnixSeconds(date) {
    return Math.floor(date.getTime() / 1000);
  }
  
  /**
   * Разбирает простые русские фразы типа:
   * - "через 2 дня"
   * - "14 февраля"
   *
   * @param {string} dateText - нормализованный текст от LLM
   * @param {Date} [now=new Date()] - "сегодня" (можно передать зафиксированную дату)
   * @returns {{ eventStartDate: number, eventEndDate: number }} unix‑секунды
   */
  function resolveEventDates(dateText, now = new Date()) {
    const trimmed = dateText.trim().toLowerCase();
  
    // === 1. "через N дней" ===
    const relDaysMatch = trimmed.match(/через\s+(\d+)\s+дн/); // дни / день / дня
    if (relDaysMatch) {
      const days = parseInt(relDaysMatch[1], 10);
      const base = startOfDay(now);
      const start = new Date(base);
      start.setDate(start.getDate() + days);
  
      const end = endOfDay(start);
  
      return {
        eventStartDate: toUnixSeconds(start),
        eventEndDate: toUnixSeconds(end),
      };
    }
  
    // === 2. "14 февраля" или "14 февраля 2026" ===
    const absMatch = trimmed.match(
      /(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+(\d{4}))?/,
    );
  
    if (absMatch) {
      const day = parseInt(absMatch[1], 10);
      const monthName = absMatch[2];
      const explicitYear = absMatch[3] ? parseInt(absMatch[3], 10) : null;
  
      const nowYear = now.getFullYear();
      const month = RUS_MONTHS[monthName];
  
      let year = explicitYear ?? nowYear;
  
      let start = startOfDay(new Date(year, month, day));
      const todayStart = startOfDay(now);
  
      // Если год не указан, и дата уже прошла — переносим на следующий год
      if (!explicitYear && start < todayStart) {
        year = year + 1;
        start = startOfDay(new Date(year, month, day));
      }
  
      const end = endOfDay(start);
  
      return {
        eventStartDate: toUnixSeconds(start),
        eventEndDate: toUnixSeconds(end),
      };
    }
  
    // === 3. Фоллбек: считаем, что событие сегодня ===
    const start = startOfDay(now);
    const end = endOfDay(now);
  
    return {
      eventStartDate: toUnixSeconds(start),
      eventEndDate: toUnixSeconds(end),
    };
  }
  
  module.exports = {
    resolveEventDates,
  };