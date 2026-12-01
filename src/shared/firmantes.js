
export const FIRMANTES = {
  retro: [
    { id: 'colaborador', etiqueta: 'Firma del Colaborador', corto: 'Colaborador', campoNombre: 'agente' },
    { id: 'supOperaciones', etiqueta: 'Firma del Supervisor de Operaciones', corto: 'Supervisor de operaciones', campoNombre: 'supervisor' },
    { id: 'analista', etiqueta: 'Firma del Analista de Calidad', corto: 'Analista de calidad', campoNombre: 'auditor', analista: true },
    { id: 'supCalidad', etiqueta: 'Firma del Supervisor de Calidad', corto: 'Supervisor de calidad', campoNombre: 'supCalidad' },
  ],
  carta: [
    { id: 'supervisor', etiqueta: 'Firma del Supervisor', corto: 'Supervisor', campoNombre: 'supervisor' },
    { id: 'analista', etiqueta: 'Firma del Analista de Calidad', corto: 'Analista de calidad', campoNombre: 'analista', analista: true },
    { id: 'agente', etiqueta: 'Firma del Asociado / Agente', corto: 'Agente', campoNombre: 'asociado' },
    { id: 'testigo', etiqueta: 'Testigo', corto: 'Testigo', campoNombre: 'testigo' },
  ],
  acta: [
    { id: 'calidad', etiqueta: 'Área de calidad', corto: 'Área de calidad', campoNombre: 'analista', analista: true },
    { id: 'supOperaciones', etiqueta: 'Supervisor de Operaciones', corto: 'Supervisor de operaciones', campoNombre: 'supervisor' },
    { id: 'agente', etiqueta: 'Agente de Operaciones', corto: 'Agente', campoNombre: 'agente' },
    { id: 'talentoHumano', etiqueta: 'Talento Humano', corto: 'Talento Humano', campoNombre: 'talentoHumano' },
  ],
}

/** Busca un firmante por tipo de documento y clave (undefined si no existe) */
export function firmanteDe(tipo, id) {
  return (FIRMANTES[tipo] || []).find((f) => f.id === id)
}