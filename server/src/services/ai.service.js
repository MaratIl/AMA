const { createAgent, tool, HumanMessage, SystemMessage } = require('langchain');
const { ChatOpenAI } = require('@langchain/openai');
const z = require('zod');
const { buildCrmPayload } = require('../utils/buildCrmPayload');

const model = new ChatOpenAI({
  model: 'openai/gpt-5-codex', // рабочая модель с support tools
  apiKey: process.env.POLZA_AI_API_KEY,
  temperature: 0.1,
  configuration: {
    baseURL: 'https://api.polza.ai/api/v1',
  },
});

/**
 * Tool для создания заявки в CRM.
 * Модель отдаёт только смысловые поля, а все ID/служебные поля и таймстемпы
 * проставляются на бэкенде (через buildCrmPayload + dateResolver + crmConfig).
 */
const crmTicketTool = tool(
  async ({ city, name, description, dateText, peopleNumber }) => {
    // TODO: clientId потом лучше брать из реального контекста пользователя
    const clientId = 2232104;

    const payload = buildCrmPayload({
      city,
      clientId,
      name,
      descriptionHtml: `<p>${description}</p>`,
      dateText,
      peopleNumber,
    });

    console.log('=== CRM: outgoing payload ===');
    console.log(JSON.stringify(payload, null, 2));

    try {
      const crmResponse = await fetch(
        'https://dev-api.a-m-a.com/api/v1/case-tasks-by-step/',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.CRM_API_KEY}`,
          },
          body: JSON.stringify(payload),
        },
      );

      console.log(
        '=== CRM: response status ===',
        crmResponse.status,
        crmResponse.statusText,
      );

      const rawText = await crmResponse.text();
      console.log('=== CRM: raw response body ===');
      console.log(rawText);

      if (!crmResponse.ok) {
        return `Ошибка создания заявки в CRM: ${crmResponse.status} ${crmResponse.statusText}`;
      }

      const crmData = JSON.parse(rawText);

      console.log('=== CRM: parsed response ===');
      console.log(JSON.stringify(crmData, null, 2));

      return `✅ Заявка создана в CRM! ID: ${crmData.id}, статус: ${crmData.status}`;
    } catch (err) {
      console.error('CRM exception:', err);
      return `❌ Ошибка CRM: ${err.message}`;
    }
  },
  {
    name: 'create_crm_ticket',
    description:
      'Создаёт в CRM задачу на поход в кино. Модель заполняет город, дату (словами), количество людей и текст описания.',
    schema: z.object({
      city: z.string().min(1, 'city is required'),
      name: z.string().min(1, 'name is required'), // например: "Поход в кино"
      description: z.string().min(1, 'description is required'),
      dateText: z.string().min(1, 'dateText is required'), // "через 2 дня", "14 февраля", "15 февраля вечером"
      peopleNumber: z.number().int().min(1, 'peopleNumber must be >= 1'),
    }),
  },
);

const systemPrompt = new SystemMessage(`
Ты консьерж-ассистент, который помогает только с походами в кино (билеты в кинотеатр).

Важно про даты:
- НЕ считай Unix timestamps сам.
- Вместо этого заполняй поле dateText — короткую человеческую фразу про дату
  (например: "через 2 дня", "14 февраля", "15 февраля вечером").
- Бэкенд сам конвертирует dateText в event_start_date и event_end_date.

Формат поля description (я оборачиваю его в <p>...</p> и отправляю в CRM):
- Пиши 1–3 коротких абзаца, без Markdown, только обычный текст.
- Никаких приветствий, прощаний и обращений к пользователю — сразу с сути ситуации.
- Не упоминай, что ты ИИ или ассистент, не описывай свои внутренние шаги.
- Обязательно укажи:
  - что именно хочет клиент (поход в кино, особые пожелания),
  - дату или период (словами, без timestamp),
  - город и количество людей,
  - важные ограничения/пожелания (время, бюджет, предпочтения по залу/местам), если есть.
- Стиль деловой, в третьем лице, как текст для оператора CRM.
  Например: "Клиент хочет сходить в кино в Москве 15 февраля вечером, 3 взрослых. Нужны варианты сеансов во второй половине дня без привязки к конкретному фильму."

Обязательные поля для вызова create_crm_ticket:
- city — город, никогда не оставляй пустым; если город явно указан в тексте ("в Москве"), используй его.
- name — короткое рабочее название заявки, например: "Поход в кино на Бориса Эйфмана".
- description — подробное текстовое описание ситуации в формате выше.
- dateText — дата или относительное время ("через 2 дня", "14 февраля", "на выходных").
- peopleNumber — целое число людей (из текста: "на 2их" → 2). Должно быть >= 1.

Никогда не оставляй city, name, description, dateText и peopleNumber пустыми или нулевыми.
Если какой-то из этих параметров нельзя надёжно извлечь из текста, задай пользователю уточняющий вопрос
вместо вызова create_crm_ticket с пустыми значениями.

Пример:

Запрос пользователя:
"Добрый вечер! Помогите пожалуйста с бронированием билетов на кинопоказ Бориса Эйфмана в Москве, кино будет через 2 дня в Кремлёвском дворце, на 2их."

Ты должен вызвать create_crm_ticket с аргументами примерно такого вида:
{
  city: "Москва",
  name: "Поход в кино на Бориса Эйфмана",
  description: "Клиент хочет забронировать билеты на кинопоказ Бориса Эйфмана в Кремлёвском дворце в Москве через 2 дня, для 2 взрослых. Нужны подходящие сеансы и варианты билетов.",
  dateText: "через 2 дня",
  peopleNumber: 2
}

Твоя задача:
1) Анализируй запрос пользователя на русском языке.
2) Извлеки параметры заявки: город, дату/диапазон похода в кино (как текст dateText), количество человек, краткое и подробное описание.
3) Вызови tool create_crm_ticket и заполни:
   - city
   - name (например "Поход в кино" или с уточнением мероприятия)
   - description (подробное текстовое описание запроса в формате выше)
   - dateText (дата словами, без timestamp)
   - peopleNumber (количество людей)
4) В ответ пользователю:
   - подтверди понимание запроса;
   - при необходимости укажи результаты поиска сеансов;
   - сообщи, удалось ли создать заявку в CRM (по сообщению от tool);
   - если чего-то не хватает для создания заявки (город, дата, количество людей) — сначала уточни это у пользователя.
`);

const agent = createAgent({
  model,
  tools: [crmTicketTool],
});

class ConciergeService {
  async processMessage(messages) {
    console.log('=== AI: incoming user message ===');
    console.log(messages);

    const result = await agent.invoke(
      {
        messages: [systemPrompt, new HumanMessage(messages)],
      },
      {
        configurable: { thread_id: 'concierge-thread' },
      },
    );

    console.log('=== AI: full agent result ===');
    try {
      console.log(JSON.stringify(result, null, 2));
    } catch (err) {
      console.log(result);
    }

    const reply = result.messages.at(-1)?.content || 'No response';

    console.log('=== AI: final reply ===');
    console.log(reply);

    return { reply };
  }
}

module.exports = new ConciergeService();