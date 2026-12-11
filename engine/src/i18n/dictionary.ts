// Template strings. Per-company copy lives in the site config, in both languages.
// Spanish follows docs/glossary.md: this site speaks usted (Legal's blocks are in usted, one register
// per page); US Mexican-Spanish trucking usage. A unit test lists the tú forms that must not appear.
import type { Locale } from "@/sites/schema";

const en = {
  draft: "DRAFT: not approved",
  skip: "Skip to content",
  menu: "Menu",
  otherLanguage: "Español",
  mainNav: "Main",
  footerNav: "Footer",
  nav: { home: "Home", careers: "Careers", contact: "Contact" },
  apply: "Apply",
  home: {
    cta: "See open positions",
    tiles: { positions: "Positions", apply: "Apply", contact: "Contact" },
    offerEyebrow: "The job",
    offerTitle: "What the job offers",
    offerLink: "See the full details",
    stepsEyebrow: "Hiring",
    stepsTitle: "How hiring works",
  },
  careers: {
    eyebrow: "Careers",
    title: "Work at {employer}",
    positions: "Open positions",
    none: "No open positions right now. Contact us and ask about the next one.",
    view: "View position",
    offer: "What the job offers",
    requirements: "Requirements",
    steps: "How hiring works",
  },
  job: {
    eyebrow: "Open position",
    location: "Location",
    type: "Type",
    schedule: "Schedule",
    pay: "Pay",
    description: "The job",
    requirements: "Requirements",
    back: "All open positions",
  },
  employmentType: { FULL_TIME: "Full time", PART_TIME: "Part time", CONTRACTOR: "Contractor", TEMPORARY: "Temporary" } as Record<string, string>,
  form: {
    title: "How to apply",
    closed: "Online applications are not open yet. The way to reach us is under the form.",
    first_name: "First name",
    last_name: "Last name",
    mobile: "Mobile number",
    email: "Email (optional)",
    city: "City you live in",
    cdl_a: "Do you have a Class A CDL?",
    years_class_a: "Years driving Class A",
    dump_experience: "Dump or belly dump experience?",
    earliest_start: "Earliest start date",
    how_heard: "How did you hear about us?",
    choose: "Choose one",
    yes: "Yes",
    no: "No",
  },
  contact: {
    eyebrow: "Contact", title: "Talk with us", phone: "Phone", email: "Email", address: "Address", hours: "Office hours",
    pending: "Contact details are published when this site opens.",
  },
  // The two notices' names, as Legal names them (JOB-SMS-01).
  legal: {
    eyebrow: "Legal",
    privacyTitle: "Applicant Privacy Notice",
    smsTitle: "Text Message Terms",
  },
  notFound: { title: "Page not found", body: "That address has no page.", link: "Go to the home page" },
  // The label before the carrier number, shown only with the identity flag on and the config asking for it.
  footer: { company: "Company", legal: "Legal", usdot: "USDOT" },
};

export type Dictionary = typeof en;

const es: Dictionary = {
  draft: "BORRADOR: no aprobado",
  skip: "Saltar al contenido",
  menu: "Menú",
  otherLanguage: "English",
  mainNav: "Principal",
  footerNav: "Pie de página",
  nav: { home: "Inicio", careers: "Empleos", contact: "Contacto" },
  apply: "Aplicar",
  home: {
    cta: "Ver vacantes",
    tiles: { positions: "Vacantes", apply: "Aplicar", contact: "Contacto" },
    offerEyebrow: "El trabajo",
    offerTitle: "Qué ofrece el trabajo",
    offerLink: "Ver todos los detalles",
    stepsEyebrow: "Contratación",
    stepsTitle: "Cómo es la contratación",
  },
  careers: {
    eyebrow: "Empleos",
    title: "Trabaje en {employer}",
    positions: "Vacantes",
    none: "Por ahora no hay vacantes. Contáctenos y pregunte por la próxima.",
    view: "Ver vacante",
    offer: "Qué ofrece el trabajo",
    requirements: "Requisitos",
    steps: "Cómo es la contratación",
  },
  job: {
    eyebrow: "Vacante",
    location: "Ubicación",
    type: "Tipo",
    schedule: "Horario",
    pay: "Pago",
    description: "El trabajo",
    requirements: "Requisitos",
    back: "Todas las vacantes",
  },
  employmentType: { FULL_TIME: "Tiempo completo", PART_TIME: "Medio tiempo", CONTRACTOR: "Contratista", TEMPORARY: "Temporal" },
  form: {
    title: "Cómo aplicar",
    closed: "Las solicitudes en línea todavía no están abiertas. Cómo contactarnos está debajo del formulario.",
    first_name: "Nombre",
    last_name: "Apellido",
    mobile: "Número de celular",
    email: "Correo (opcional)",
    city: "Ciudad donde vive",
    cdl_a: "¿Tiene CDL clase A?",
    years_class_a: "Años manejando clase A",
    dump_experience: "¿Tiene experiencia en volteo o góndola?",
    earliest_start: "Primera fecha en que puede empezar",
    how_heard: "¿Cómo supo de nosotros?",
    choose: "Elija una opción",
    yes: "Sí",
    no: "No",
  },
  contact: {
    eyebrow: "Contacto", title: "Hable con nosotros", phone: "Teléfono", email: "Correo", address: "Dirección", hours: "Horario de oficina",
    pending: "Los datos de contacto se publican cuando abra este sitio.",
  },
  legal: {
    eyebrow: "Legal",
    privacyTitle: "Aviso de Privacidad para Solicitantes",
    smsTitle: "Términos de Mensajes de Texto",
  },
  notFound: { title: "No encontramos esa página", body: "Esa dirección no tiene página.", link: "Ir al inicio" },
  footer: { company: "Empresa", legal: "Legal", usdot: "USDOT" },
};

export const dictionary: Record<Locale, Dictionary> = { en, es };

/** "/careers" in Spanish is "/es/careers"; English has no prefix. */
export function localePath(path: string, locale: Locale): string {
  if (locale === "en") return path;
  if (path === "/") return "/es";
  return path.startsWith("/#") ? `/es${path.slice(1)}` : `/es${path}`;
}
