import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, PieChart, Pie, Cell } from 'recharts';
import { fetchResumen, fetchVolumenDiario, fetchEmbudo, fetchAciertoIa, fetchCuellosBotella } from '../api/metricas.api';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { ESTADO_LABELS } from '@/lib/constants';
import { formatMinutes } from '@/lib/utils';

const COLORS = ['#2563eb','#0d9488','#f59e0b','#ef4444','#8b5cf6','#64748b','#10b981'];

export function MetricasPage() {
  const resumenQ = useQuery({ queryKey: ['kpi','resumen'], queryFn: fetchResumen });
  const volumenQ = useQuery({ queryKey: ['kpi','volumen'], queryFn: fetchVolumenDiario });
  const embudoQ = useQuery({ queryKey: ['kpi','embudo'], queryFn: fetchEmbudo });
  const aciertoQ = useQuery({ queryKey: ['kpi','acierto'], queryFn: fetchAciertoIa });
  const cuellosQ = useQuery({ queryKey: ['kpi','cuellos'], queryFn: fetchCuellosBotella });

  const r = resumenQ.data as any;
  const volumen = (volumenQ.data as any[]).map((d) => ({ ...d, dia: String(d.dia).slice(5) }));
  const embudo = (embudoQ.data as any[]).map((d) => ({ ...d, name: ESTADO_LABELS[d.estado as keyof typeof ESTADO_LABELS] || d.estado }));
  const acierto = (aciertoQ.data as any[]).map((d) => ({ ...d, periodo: String(d.periodo).slice(0,7), tasa: Number(d.tasa_acierto_pct ?? 0) }));
  const cuellos = (cuellosQ.data as any[]).map((d) => ({ ...d, horas: Number(d.horas_promedio_permanencia ?? 0) }));

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold text-slate-900">Métricas</h1><p className="text-sm text-slate-500">Indicadores para contraste de hipótesis de la tesis.</p></div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Total expedientes" value={r?.total_expedientes ?? '-'} />
        <Kpi title="En trámite" value={r?.en_tramite ?? '-'} />
        <Kpi title="Atendidos" value={r?.atendidos ?? '-'} />
        <Kpi title="Vencidos" value={r?.vencidos ?? '-'} tone="danger" />
        <Kpi title="Urgentes pendientes" value={r?.urgentes_pendientes ?? '-'} tone="warn" />
        <Kpi title="Tiempo prom. total" value={r ? formatMinutes(Number(r.horas_promedio_total) * 60) : '-'} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><h2 className="font-semibold text-slate-900">Volumen diario</h2></CardHeader>
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumen}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="dia" fontSize={12} /><YAxis fontSize={12} /><Tooltip /><Bar dataKey="total" fill="#2563eb" name="Total" /></BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader><h2 className="font-semibold text-slate-900">Embudo por estado</h2></CardHeader>
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={embudo} dataKey="total" nameKey="name" outerRadius={100} label>{embudo.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie><Tooltip /></PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader><h2 className="font-semibold text-slate-900">Acierto IA (%)</h2></CardHeader>
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={acierto}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="periodo" fontSize={12} /><YAxis domain={[0,100]} fontSize={12} /><Tooltip /><Line type="monotone" dataKey="tasa" stroke="#0d9488" name="Tasa acierto" /></LineChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>

        <Card>
          <CardHeader><h2 className="font-semibold text-slate-900">Cuellos de botella por área (horas)</h2></CardHeader>
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cuellos} layout="vertical" margin={{ left: 30 }}><CartesianGrid strokeDasharray="3 3" /><XAxis type="number" fontSize={12} /><YAxis type="category" dataKey="area" width={140} fontSize={11} /><Tooltip /><Bar dataKey="horas" fill="#f59e0b" name="Horas promedio" /></BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function Kpi({ title, value, tone }: { title: string; value: React.ReactNode; tone?: 'danger' | 'warn' }) {
  const toneCls = tone === 'danger' ? 'text-red-600' : tone === 'warn' ? 'text-amber-600' : 'text-slate-900';
  return <Card><CardBody><div className="text-sm text-slate-500">{title}</div><div className={`mt-1 text-2xl font-bold ${toneCls}`}>{value}</div></CardBody></Card>;
}
