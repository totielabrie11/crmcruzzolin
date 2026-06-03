// src/components/clients/ClientForm.jsx
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import api from '../../utils/api';
import { Modal, Input, Select, Textarea, Button } from '../ui';

const STATUS_OPTIONS = ['prospecto','contactado','visita_programada','visitado','cotizado','negociacion','cliente_activo','cliente_inactivo','perdido'];
const POTENTIAL_OPTIONS = ['bajo','medio','alto','muy_alto'];
const CATEGORY_OPTIONS  = ['A','B','C'];
const SIZE_OPTIONS      = ['micro','pequeña','mediana','grande'];

export default function ClientForm({ open, onClose, onSuccess, initial = {} }) {
  const [form, setForm] = useState({
    razon_social: '', nombre_comercial: '', cuit: '', rubro: '', company_size: '',
    pais: 'Argentina', provincia: '', ciudad: '', direccion: '',
    contacto_nombre: '', contacto_cargo: '', contacto_telefono: '', contacto_whatsapp: '', contacto_email: '',
    status: 'prospecto', categoria: 'B', potencial_compra: 'medio', facturacion_estimada: '',
    observaciones: '',
    ...initial
  });
  const [tab, setTab] = useState('basico');

  const mutation = useMutation({
    mutationFn: (data) => initial.id ? api.put(`/clients/${initial.id}`, data) : api.post('/clients', data),
    onSuccess: () => onSuccess?.(),
  });

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const tabs = [
    { id: 'basico',    label: 'Básico' },
    { id: 'ubicacion', label: 'Ubicación' },
    { id: 'contacto',  label: 'Contacto' },
    { id: 'comercial', label: 'Comercial' },
  ];

  return (
    <Modal open={open} onClose={onClose} title={initial.id ? 'Editar cliente' : 'Nuevo cliente'} size="lg">
      {/* Tabs */}
      <div className="flex gap-1 mb-5 bg-slate-100 dark:bg-slate-800 rounded-lg p-1">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all ${tab === t.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'basico' && (
        <div className="space-y-4">
          <Input label="Razón social *" value={form.razon_social} onChange={set('razon_social')} required/>
          <Input label="Nombre comercial" value={form.nombre_comercial} onChange={set('nombre_comercial')}/>
          <div className="grid grid-cols-2 gap-4">
            <Input label="CUIT" value={form.cuit} onChange={set('cuit')} placeholder="20-12345678-9"/>
            <Input label="Rubro" value={form.rubro} onChange={set('rubro')}/>
          </div>
          <Select label="Tamaño de empresa" value={form.company_size} onChange={set('company_size')}>
            <option value="">Seleccionar</option>
            {SIZE_OPTIONS.map(o => <option key={o} value={o} className="capitalize">{o}</option>)}
          </Select>
          <Input label="Sitio web" value={form.website || ''} onChange={set('website')} placeholder="https://"/>
        </div>
      )}

      {tab === 'ubicacion' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="País" value={form.pais} onChange={set('pais')}/>
            <Input label="Provincia" value={form.provincia} onChange={set('provincia')}/>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Ciudad" value={form.ciudad} onChange={set('ciudad')}/>
            <Input label="Código postal" value={form.codigo_postal || ''} onChange={set('codigo_postal')}/>
          </div>
          <Input label="Dirección" value={form.direccion} onChange={set('direccion')}/>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Latitud" type="number" value={form.lat || ''} onChange={set('lat')} placeholder="-34.6037"/>
            <Input label="Longitud" type="number" value={form.lng || ''} onChange={set('lng')} placeholder="-58.3816"/>
          </div>
        </div>
      )}

      {tab === 'contacto' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Nombre" value={form.contacto_nombre} onChange={set('contacto_nombre')}/>
            <Input label="Cargo" value={form.contacto_cargo} onChange={set('contacto_cargo')}/>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Teléfono" value={form.contacto_telefono} onChange={set('contacto_telefono')}/>
            <Input label="WhatsApp" value={form.contacto_whatsapp} onChange={set('contacto_whatsapp')}/>
          </div>
          <Input label="Email" type="email" value={form.contacto_email} onChange={set('contacto_email')}/>
        </div>
      )}

      {tab === 'comercial' && (
        <div className="space-y-4">
          <Select label="Estado" value={form.status} onChange={set('status')}>
            {STATUS_OPTIONS.map(o => <option key={o} value={o} className="capitalize">{o.replace('_',' ')}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-4">
            <Select label="Categoría" value={form.categoria || ''} onChange={set('categoria')}>
              <option value="">Sin categoría</option>
              {CATEGORY_OPTIONS.map(o => <option key={o} value={o}>{o}</option>)}
            </Select>
            <Select label="Potencial de compra" value={form.potencial_compra || ''} onChange={set('potencial_compra')}>
              <option value="">Sin definir</option>
              {POTENTIAL_OPTIONS.map(o => <option key={o} value={o} className="capitalize">{o}</option>)}
            </Select>
          </div>
          <Input label="Facturación estimada (ARS)" type="number" value={form.facturacion_estimada || ''} onChange={set('facturacion_estimada')}/>
          <Textarea label="Observaciones" value={form.observaciones || ''} onChange={set('observaciones')} rows={3}/>
        </div>
      )}

      {mutation.isError && (
        <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-sm text-red-600">
          {mutation.error?.response?.data?.error || 'Error al guardar'}
        </div>
      )}

      <div className="flex justify-end gap-3 mt-6">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button loading={mutation.isPending} onClick={() => mutation.mutate(form)}>
          {initial.id ? 'Guardar cambios' : 'Crear cliente'}
        </Button>
      </div>
    </Modal>
  );
}
