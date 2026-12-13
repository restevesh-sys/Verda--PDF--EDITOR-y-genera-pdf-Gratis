import { PAGE_PRESETS, PageData, PagePresetKey, TextStyle } from '../types/pdf';

export function uid(prefix = 'el'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

export function createDefaultTextStyle(overrides?: Partial<TextStyle>): TextStyle {
  return {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontSize: 15,
    bold: false,
    italic: false,
    underline: false,
    align: 'left',
    color: '#191E18',
    bgColor: 'transparent',
    lineHeight: 1.4,
    opacity: 1,
    ...overrides,
  };
}

export function createBlankPage(preset: PagePresetKey = 'a4'): PageData {
  const { width, height } = PAGE_PRESETS[preset];
  return {
    id: uid('pg'),
    width,
    height,
    rotation: 0,
    bgImageDataUrl: null,
    elements: [],
    strokes: [],
  };
}

export type TemplateId = 'blank' | 'letter' | 'invoice' | 'resume' | 'agreement';

export interface TemplateMeta {
  id: TemplateId;
  title: string;
  category: string;
  description: string;
}

export const TEMPLATES_LIST: TemplateMeta[] = [
  {
    id: 'blank',
    title: 'Hoja en Blanco',
    category: 'Lienzo libre',
    description: 'Página limpia lista para redactar, dibujar o insertar imágenes.',
  },
  {
    id: 'letter',
    title: 'Carta Formal',
    category: 'Editorial',
    description: 'Estructura sobria con membrete, fecha, cuerpo y espacio de firma.',
  },
  {
    id: 'invoice',
    title: 'Factura de Servicios',
    category: 'Administración',
    description: 'Plantilla con desglose de partidas, subtotal, impuestos y total.',
  },
  {
    id: 'resume',
    title: 'Currículum Editorial',
    category: 'Profesional',
    description: 'Jerarquía clara para perfil, experiencia reciente y formación.',
  },
  {
    id: 'agreement',
    title: 'Acuerdo y Conformidad',
    category: 'Legal ligero',
    description: 'Documento de entrega con cláusulas resumidas y bloques de firma.',
  },
];

export function buildTemplatePage(templateId: TemplateId, preset: PagePresetKey = 'a4'): PageData {
  const page = createBlankPage(preset);

  if (templateId === 'blank') {
    return page;
  }

  if (templateId === 'letter') {
    page.elements = [
      {
        id: uid(),
        type: 'rect',
        x: 52,
        y: 52,
        w: 491,
        h: 4,
        style: { strokeColor: 'transparent', fillColor: '#496B2E', strokeWidth: 0, opacity: 1 },
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 72,
        content: 'CARTA DE PRESENTACIÓN',
        style: createDefaultTextStyle({
          fontFamily: '"Playfair Display", serif',
          fontSize: 26,
          bold: true,
          color: '#191E18',
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 112,
        content: 'Ciudad de México · 12 de diciembre de 2026',
        style: createDefaultTextStyle({
          fontSize: 12,
          color: '#586357',
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 164,
        content: 'Estimado equipo directivo:',
        style: createDefaultTextStyle({
          fontSize: 14,
          bold: true,
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 202,
        content:
          'Por medio de la presente compartimos nuestra propuesta editorial actualizada.\nHaz doble clic sobre cualquier bloque de texto para editar su contenido,\najustar la tipografía desde el panel derecho o agregar tu firma manuscrita.\n\nTodos los cambios se procesan localmente en tu navegador y se exportan\nen alta definición con un solo clic.',
        style: createDefaultTextStyle({
          fontFamily: '"Lora", serif',
          fontSize: 13.5,
          lineHeight: 1.6,
        }),
      },
      {
        id: uid(),
        type: 'line',
        x: 52,
        y: 418,
        w: 190,
        h: 2,
        style: { strokeColor: '#496B2E', fillColor: 'transparent', strokeWidth: 1.5, opacity: 0.7 },
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 430,
        content: 'Atentamente,\nElena Mendoza\nDirección Creativa · Estudio Verda',
        style: createDefaultTextStyle({
          fontSize: 13,
          lineHeight: 1.5,
        }),
      },
    ];
    return page;
  }

  if (templateId === 'invoice') {
    page.elements = [
      {
        id: uid(),
        type: 'text',
        x: 50,
        y: 52,
        content: 'FACTURA',
        style: createDefaultTextStyle({
          fontFamily: '"Playfair Display", serif',
          fontSize: 30,
          bold: true,
          color: '#496B2E',
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 375,
        y: 60,
        content: 'Folio: #2026-0148\nFecha: 12/12/2026\nVencimiento: 27/12/2026',
        style: createDefaultTextStyle({
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 11,
          align: 'right',
          color: '#586357',
          lineHeight: 1.55,
        }),
      },
      {
        id: uid(),
        type: 'rect',
        x: 50,
        y: 126,
        w: 495,
        h: 74,
        style: { strokeColor: '#D6DDD0', fillColor: '#F6F7F3', strokeWidth: 1, opacity: 1 },
      },
      {
        id: uid(),
        type: 'text',
        x: 64,
        y: 138,
        content: 'EMISOR\nEstudio Verda Diseño S.A.\ncontacto@estudioverda.com',
        style: createDefaultTextStyle({ fontSize: 11.5, lineHeight: 1.5 }),
      },
      {
        id: uid(),
        type: 'text',
        x: 310,
        y: 138,
        content: 'FACTURAR A\nCliente Ejemplo S.R.L.\nAv. Reforma 420, Piso 6',
        style: createDefaultTextStyle({ fontSize: 11.5, lineHeight: 1.5 }),
      },
      {
        id: uid(),
        type: 'rect',
        x: 50,
        y: 224,
        w: 495,
        h: 28,
        style: { strokeColor: 'transparent', fillColor: '#191E18', strokeWidth: 0, opacity: 1 },
      },
      {
        id: uid(),
        type: 'text',
        x: 62,
        y: 230,
        content: 'DESCRIPCIÓN DEL SERVICIO                         CANT.      IMPORTE',
        style: createDefaultTextStyle({
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 10.5,
          bold: true,
          color: '#FFFFFF',
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 62,
        y: 266,
        content:
          '01. Diseño de identidad visual y manual             1        $1,450.00\n02. Maquetación de catálogo interactivo             1          $680.00\n03. Optimización tipográfica y pruebas              2          $320.00',
        style: createDefaultTextStyle({
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 11,
          lineHeight: 2.1,
        }),
      },
      {
        id: uid(),
        type: 'line',
        x: 50,
        y: 368,
        w: 495,
        h: 2,
        style: { strokeColor: '#D6DDD0', fillColor: 'transparent', strokeWidth: 1, opacity: 1 },
      },
      {
        id: uid(),
        type: 'text',
        x: 315,
        y: 386,
        content: 'Subtotal:               $2,450.00\nIVA (16%):                $392.00\nTOTAL A PAGAR:          $2,842.00',
        style: createDefaultTextStyle({
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 12,
          bold: true,
          lineHeight: 1.8,
          color: '#191E18',
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 50,
        y: 498,
        content: 'Condiciones: Pago mediante transferencia bancaria dentro de los 15 días posteriores a la emisión.',
        style: createDefaultTextStyle({ fontSize: 11, color: '#586357' }),
      },
    ];
    return page;
  }

  if (templateId === 'resume') {
    page.elements = [
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 52,
        content: 'ALEXA MORALES',
        style: createDefaultTextStyle({
          fontFamily: '"Playfair Display", serif',
          fontSize: 32,
          bold: true,
          color: '#191E18',
        }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 98,
        content: 'Diseñadora de Producto Digital · alexa@ejemplo.com · Madrid, España',
        style: createDefaultTextStyle({
          fontSize: 12,
          bold: true,
          color: '#496B2E',
        }),
      },
      {
        id: uid(),
        type: 'line',
        x: 52,
        y: 128,
        w: 491,
        h: 2,
        style: { strokeColor: '#D6DDD0', fillColor: 'transparent', strokeWidth: 1, opacity: 1 },
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 148,
        content: 'PERFIL PROFESIONAL',
        style: createDefaultTextStyle({ fontSize: 12, bold: true, color: '#496B2E' }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 174,
        content:
          'Especialista en diseño de interfaces editoriales, sistemas de diseño y\nexperiencias digitales centradas en claridad y accesibilidad con más de\n6 años liderando equipos multidisciplinarios.',
        style: createDefaultTextStyle({ fontSize: 13, lineHeight: 1.55, color: '#3B423B' }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 266,
        content: 'EXPERIENCIA RECIENTE',
        style: createDefaultTextStyle({ fontSize: 12, bold: true, color: '#496B2E' }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 294,
        content:
          'Lead Product Designer — Estudio Botánica (2023 – Presente)\n• Rediseñé el flujo documental principal reduciendo tiempos de tarea en 38%.\n• Creé la librería de componentes accesibles usada por 4 equipos de producto.\n\nUI/UX Designer — Taller Norte (2020 – 2023)\n• Diseñé aplicaciones web SaaS de analítica y herramientas colaborativas.\n• Conduje sesiones de pruebas con usuarios y prototipado de alta fidelidad.',
        style: createDefaultTextStyle({ fontSize: 12.5, lineHeight: 1.6 }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 472,
        content: 'FORMACIÓN Y COMPETENCIAS',
        style: createDefaultTextStyle({ fontSize: 12, bold: true, color: '#496B2E' }),
      },
      {
        id: uid(),
        type: 'text',
        x: 52,
        y: 498,
        content:
          'Grado en Diseño Industrial y Digital — Universidad Politécnica\nHerramientas: Figma, Sistemas de Diseño, Tipografía, HTML/CSS, Accesibilidad AA',
        style: createDefaultTextStyle({ fontSize: 12.5, lineHeight: 1.6, color: '#3B423B' }),
      },
    ];
    return page;
  }

  // agreement
  page.elements = [
    {
      id: uid(),
      type: 'text',
      x: 52,
      y: 54,
      content: 'ACTA DE ENTREGA Y CONFORMIDAD',
      style: createDefaultTextStyle({
        fontFamily: '"Playfair Display", serif',
        fontSize: 23,
        bold: true,
        color: '#191E18',
      }),
    },
    {
      id: uid(),
      type: 'text',
      x: 52,
      y: 94,
      content: 'Referencia: ENT-2026-09 · Fecha: 12 de diciembre de 2026',
      style: createDefaultTextStyle({ fontSize: 11.5, color: '#586357' }),
    },
    {
      id: uid(),
      type: 'text',
      x: 52,
      y: 142,
      content:
        'Mediante el presente documento, las partes dejan constancia de la entrega\ny revisión satisfactoria de los entregables acordados en la fase actual:\n\n1. Documentación técnica y archivos editables en formato final.\n2. Revisión de calidad visual, tipográfica y compatibilidad.\n3. Transferencia de permisos de uso y publicación conforme al contrato.',
      style: createDefaultTextStyle({ fontFamily: '"Lora", serif', fontSize: 13.5, lineHeight: 1.65 }),
    },
    {
      id: uid(),
      type: 'rect',
      x: 52,
      y: 356,
      w: 225,
      h: 96,
      style: { strokeColor: '#C5CFC0', fillColor: '#F6F7F3', strokeWidth: 1, opacity: 1 },
    },
    {
      id: uid(),
      type: 'rect',
      x: 316,
      y: 356,
      w: 225,
      h: 96,
      style: { strokeColor: '#C5CFC0', fillColor: '#F6F7F3', strokeWidth: 1, opacity: 1 },
    },
    {
      id: uid(),
      type: 'text',
      x: 64,
      y: 422,
      content: 'Firma de quien entrega',
      style: createDefaultTextStyle({ fontSize: 11, color: '#586357' }),
    },
    {
      id: uid(),
      type: 'text',
      x: 328,
      y: 422,
      content: 'Firma de conformidad',
      style: createDefaultTextStyle({ fontSize: 11, color: '#586357' }),
    },
  ];
  return page;
}
