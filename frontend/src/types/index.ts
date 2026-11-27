export type RoleCode = 'ADMIN' | 'RECEPCIONISTA' | 'SOPORTE';

export interface User {
  id: string;
  code: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: 'ACTIVO' | 'INACTIVO';
  role: RoleCode;
  roleName: string;
  permissions: string[];
  lastLoginAt?: string | null;
}

export type PatientStatus = 'ACTIVO' | 'INACTIVO' | 'BLOQUEADO';
export type ConsentStatus = 'PENDIENTE' | 'OTORGADO' | 'RECHAZADO' | 'REVOCADO';

export interface Patient {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  phone: string;
  phoneNormalized: string;
  email?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  birthDate?: string | null;
  status: PatientStatus;
  consentStatus: ConsentStatus;
  consentDate?: string | null;
  consentSource?: string | null;
  consentRevokedAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { appointments: number; messages?: number };
  appointments?: Appointment[];
  consents?: PatientConsent[];
  waitlist?: WaitlistEntry[];
  stats?: {
    total: number;
    attended: number;
    absent: number;
    cancelled: number;
    upcoming: number;
  };
  nextAppointment?: Appointment | null;
}

export interface PatientConsent {
  id: string;
  status: ConsentStatus;
  source: string;
  evidence?: string | null;
  createdAt: string;
}

export type AppointmentStatus =
  | 'PROGRAMADA'
  | 'PENDIENTE_CONFIRMACION'
  | 'CONFIRMADA'
  | 'CANCELADA'
  | 'REPROGRAMADA'
  | 'ATENDIDA'
  | 'AUSENTE';

export interface Specialty {
  id: string;
  code: string;
  name: string;
  color: string;
  durationMin: number;
  active: boolean;
}

export interface Dentist {
  id: string;
  code: string;
  firstName: string;
  lastName: string;
  specialtyId: string;
  specialty?: Specialty;
  color: string;
  active: boolean;
}

export interface Office {
  id: string;
  code: string;
  name: string;
  floor?: string | null;
  active: boolean;
}

export interface Appointment {
  id: string;
  code: string;
  patientId: string;
  patient: Patient;
  dentistId: string;
  dentist: Dentist;
  specialtyId: string;
  specialty: Specialty;
  officeId: string;
  office: Office;
  startsAt: string;
  endsAt: string;
  durationMin: number;
  status: AppointmentStatus;
  observations?: string | null;
  cancellationReason?: string | null;
  confirmedAt?: string | null;
  confirmationRequestedAt?: string | null;
  cancelledAt?: string | null;
  attendedAt?: string | null;
  createdAt: string;
  statusHistory?: AppointmentStatusHistory[];
  reminders?: ReminderJob[];
  messages?: WhatsAppMessage[];
}

export interface AppointmentStatusHistory {
  id: string;
  fromStatus?: AppointmentStatus | null;
  toStatus: AppointmentStatus;
  reason?: string | null;
  createdAt: string;
  changedBy?: { firstName: string; lastName: string } | null;
}

export type MessageStatus =
  | 'QUEUED'
  | 'SENDING'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'RECEIVED'
  | 'TEST_MODE'
  | 'CANCELLED';

export interface WhatsAppMessage {
  id: string;
  patientId?: string | null;
  patient?: Partial<Patient> | null;
  appointmentId?: string | null;
  appointment?: { id: string; code: string; startsAt: string } | null;
  template?: { name: string; language: string } | null;
  direction: 'INBOUND' | 'OUTBOUND';
  type: 'TEXT' | 'TEMPLATE' | 'INTERACTIVE' | 'IMAGE' | 'DOCUMENT' | 'AUDIO' | 'SYSTEM';
  status: MessageStatus;
  toPhone?: string | null;
  fromPhone?: string | null;
  body?: string | null;
  metaMessageId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface WhatsAppTemplate {
  id: string;
  name: string;
  language: string;
  category: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAUSED' | 'LOCAL';
  body: string;
  headerText?: string | null;
  footerText?: string | null;
  buttons?: { type: string; text: string; value?: string }[] | null;
  metaTemplateId?: string | null;
  active: boolean;
  updatedAt: string;
}

export interface WhatsAppConnection {
  configured: boolean;
  testMode: boolean;
  apiVersion: string;
  phoneNumberId: string | null;
  wabaId: string | null;
  tokenConfigured: boolean;
  verifyTokenConfigured: boolean;
  appSecretConfigured: boolean;
  webhookUrl: string;
  templates: { h24: string; h3: string };
  modeLabel: string;
}

export interface WhatsAppOverview {
  connection: WhatsAppConnection;
  metrics: {
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    testMode: number;
    received: number;
  };
  templates: WhatsAppTemplate[];
  recentEvents: {
    id: string;
    eventType: string;
    processed: boolean;
    error?: string | null;
    receivedAt: string;
  }[];
}

export type ReminderType = 'REMINDER_24H' | 'REMINDER_3H';
export type ReminderStatus = 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED' | 'SKIPPED' | 'CANCELLED';

export interface ReminderJob {
  id: string;
  appointmentId: string;
  type: ReminderType;
  scheduledFor: string;
  status: ReminderStatus;
  attempts: number;
  maxAttempts: number;
  lastError?: string | null;
  executedAt?: string | null;
  appointment?: Appointment;
  message?: { id: string; status: MessageStatus; metaMessageId?: string | null; errorMessage?: string | null } | null;
}

export interface WaitlistEntry {
  id: string;
  patientId: string;
  patient: Patient;
  specialtyId: string;
  specialty: Specialty;
  preferredFrom?: string | null;
  preferredTo?: string | null;
  preferredDays?: string[] | null;
  preferredTime?: string | null;
  priority: number;
  status: 'ACTIVO' | 'NOTIFICADO' | 'CONTACTADO' | 'AGENDADO' | 'EXPIRADO' | 'CANCELADO';
  notes?: string | null;
  notifiedAt?: string | null;
  contactedAt?: string | null;
  recoveredAppointmentId?: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
  title: string;
  message: string;
  appointmentId?: string | null;
  readAt?: string | null;
  createdAt: string;
  appointment?: {
    code: string;
    startsAt: string;
    patient?: { firstName: string; lastName: string };
  } | null;
}

export interface Metrics {
  totalAppointments: number;
  scheduled: number;
  confirmed: number;
  pendingConfirmation: number;
  attended: number;
  cancelled: number;
  rescheduled: number;
  absent: number;
  remindersSent: number;
  messagesSent: number;
  messagesDelivered: number;
  messagesFailed: number;
  testMessages: number;
  absenceRate: number;
  confirmationRate: number;
  cancellationRate: number;
  rescheduleRate: number;
  deliveryRate: number;
  slotRecoveryRate: number;
  newPatients: number;
  totalPatients: number;
  recoveredSlots: number;
  cancelledSlots: number;
}

export interface DashboardData {
  period: { key: string; start: string; end: string };
  metrics: Metrics;
  charts: {
    monthly: { key: string; label: string; total: number; attended: number; absent: number; cancelled: number; confirmed: number }[];
    bySpecialty: { name: string; value: number; color: string }[];
    statusDistribution: { status: AppointmentStatus; value: number }[];
    reminders: { sent: number; delivered: number; failed: number; testMode: number };
  };
  todayAppointments: Appointment[];
  upcoming: Appointment[];
  alerts: NotificationItem[];
  beforeAfter: BeforeAfter | null;
  testMode: boolean;
}

export interface BeforeAfter {
  implementationDate: string;
  before: Metrics;
  after: Metrics;
  absence: {
    beforeRate: number;
    afterRate: number;
    percentagePoints: number;
    relativeReduction: number;
    goalRelative: number;
    goalMet: boolean;
  };
  confirmation: {
    beforeRate: number;
    afterRate: number;
    percentagePoints: number;
  };
}

export interface ReportsData {
  range: { start: string; end: string };
  metrics: Metrics;
  beforeAfter: BeforeAfter | null;
  series: { key: string; label: string; total: number; attended: number; absent: number; cancelled: number; confirmed: number }[];
  bySpecialty: { name: string; value: number }[];
  byDentist: { name: string; value: number }[];
  messages: { status: string; value: number }[];
  definitions: Record<string, string>;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: { testMode?: boolean; sentToMeta?: boolean; note?: string };
}

export interface ClinicSettings {
  id: string;
  clinicName: string;
  branch: string;
  address: string;
  phone: string;
  mapsUrl: string;
  timezone: string;
  reminderHours: number[];
  implementationDate: string;
  baselineAbsenceRate?: number | null;
  baselineConfirmationRate?: number | null;
  whatsappTestMode: boolean;
  updatedAt: string;
}
