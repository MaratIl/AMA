const { resolveEventDates } = require('../utils/dateResolver');
const crmConfig = require('./crmConfig');

function buildCrmPayload({ city, clientId, name, descriptionHtml, dateText, peopleNumber }) {
  const { eventStartDate, eventEndDate } = resolveEventDates(dateText, new Date());
  const completionDate = eventEndDate;

  return {
    incoming_source_id: crmConfig.incomingSourceId,
    contact_type: crmConfig.contactType,
    department_id: crmConfig.rootDepartmentId,
    city,
    country_code: crmConfig.countryCode,
    client_program_id: crmConfig.clientProgramId,
    name,
    client_id: clientId,
    contact_data: String(clientId),
    tasks: [
      {
        client_id: clientId,
        callback_source_id: crmConfig.incomingSourceId,
        department_id: crmConfig.taskDepartmentId,
        service_name: 'Кино',
        service_id: crmConfig.serviceId,
        service: crmConfig.serviceCode,
        completion_date: completionDate,
        short_description: name,
        description: descriptionHtml,
        executor_id: crmConfig.executorId,
        event_start_date: eventStartDate,
        event_end_date: eventEndDate,
        country_code: crmConfig.countryCode,
        city,
        people_number: String(peopleNumber),
        suggested_providers_ids: [],
        class_transport_other: null,
      },
    ],
  };
}

module.exports = { buildCrmPayload };