import { useState } from 'react';
import { supabase, MigrationLocation } from '../lib/supabase';
import { MapPin, Plus, Trash2, Save, X } from 'lucide-react';
import { LocationPicker } from './LocationPicker';

interface LocationsManagerProps {
  memberId: string;
  locations: MigrationLocation[];
  onUpdate: () => void;
}

interface LocationForm {
  location_name: string;
  latitude: string;
  longitude: string;
  start_year: string;
  end_year: string;
  location_type: 'birth' | 'lived' | 'current' | 'death';
  duration_years: string;
  notes: string;
}

const EMPTY_FORM: LocationForm = {
  location_name: '',
  latitude: '',
  longitude: '',
  start_year: '',
  end_year: '',
  location_type: 'lived',
  duration_years: '',
  notes: '',
};

const LOCATION_TYPE_LABELS = {
  birth: 'Naissance',
  lived: 'A vécu',
  current: 'Actuel',
  death: 'Décès',
};

export function LocationsManager({ memberId, locations, onUpdate }: LocationsManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<LocationForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const memberLocations = locations.filter(loc => loc.family_member_id === memberId);

  const handleStartAdd = () => {
    setFormData(EMPTY_FORM);
    setIsAdding(true);
    setEditingId(null);
  };

  const handleStartEdit = (location: MigrationLocation) => {
    setFormData({
      location_name: location.location_name,
      latitude: location.latitude?.toString() || '',
      longitude: location.longitude?.toString() || '',
      start_year: location.start_year?.toString() || '',
      end_year: location.end_year?.toString() || '',
      location_type: location.location_type,
      duration_years: location.duration_years?.toString() || '',
      notes: location.notes || '',
    });
    setEditingId(location.id);
    setIsAdding(false);
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setError('');
  };

  const handleSave = async () => {
    if (!formData.location_name) {
      setError('Le nom du lieu est requis');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const maxOrderIndex = Math.max(...memberLocations.map(loc => loc.order_index), -1);

      const locationData = {
        family_member_id: memberId,
        location_name: formData.location_name,
        latitude: formData.latitude ? parseFloat(formData.latitude) : null,
        longitude: formData.longitude ? parseFloat(formData.longitude) : null,
        start_year: formData.start_year ? parseInt(formData.start_year) : null,
        end_year: formData.end_year ? parseInt(formData.end_year) : null,
        location_type: formData.location_type,
        duration_years: formData.duration_years ? parseFloat(formData.duration_years) : null,
        notes: formData.notes || null,
        order_index: editingId ? undefined : maxOrderIndex + 1,
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from('migration_locations')
          .update(locationData)
          .eq('id', editingId);

        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('migration_locations')
          .insert([locationData]);

        if (insertError) throw insertError;
      }

      onUpdate();
      handleCancel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (locationId: string) => {
    if (!confirm('Voulez-vous vraiment supprimer ce lieu ?')) return;

    setLoading(true);
    try {
      const { error: deleteError } = await supabase
        .from('migration_locations')
        .delete()
        .eq('id', locationId);

      if (deleteError) throw deleteError;
      onUpdate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la suppression');
    } finally {
      setLoading(false);
    }
  };

  const handleLocationSelect = (data: { name: string; latitude: number; longitude: number }) => {
    setFormData({
      ...formData,
      location_name: data.name,
      latitude: data.latitude.toFixed(6),
      longitude: data.longitude.toFixed(6),
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <MapPin size={20} className="text-blue-600" />
          Lieux de vie
        </h3>
        {!isAdding && !editingId && (
          <button
            onClick={handleStartAdd}
            className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-semibold"
          >
            <Plus size={16} />
            Ajouter
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {(isAdding || editingId) && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
          <div className="col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Sélectionner un lieu <span className="text-red-500">*</span>
            </label>
            <LocationPicker
              onLocationSelect={handleLocationSelect}
              initialLocation={{
                name: formData.location_name,
                latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
                longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
              <select
                value={formData.location_type}
                onChange={(e) => setFormData({ ...formData, location_type: e.target.value as LocationForm['location_type'] })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                {Object.entries(LOCATION_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Durée (années)</label>
              <input
                type="number"
                step="0.1"
                value={formData.duration_years}
                onChange={(e) => setFormData({ ...formData, duration_years: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Ex: 5"
              />
            </div>


            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Année début</label>
              <input
                type="number"
                value={formData.start_year}
                onChange={(e) => setFormData({ ...formData, start_year: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Ex: 1990"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Année fin</label>
              <input
                type="number"
                value={formData.end_year}
                onChange={(e) => setFormData({ ...formData, end_year: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Ex: 2000"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Notes</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                placeholder="Informations supplémentaires..."
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={handleCancel}
              className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 text-sm font-semibold"
              disabled={loading}
            >
              <X size={16} className="inline mr-1" />
              Annuler
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-semibold disabled:opacity-50"
              disabled={loading}
            >
              <Save size={16} className="inline mr-1" />
              Enregistrer
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {memberLocations.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Aucun lieu enregistré</p>
        ) : (
          memberLocations
            .sort((a, b) => a.order_index - b.order_index)
            .map((location, index) => (
              <div
                key={location.id}
                className="bg-white border border-gray-200 rounded-lg p-3 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-bold text-gray-500">#{index + 1}</span>
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-semibold">
                        {LOCATION_TYPE_LABELS[location.location_type]}
                      </span>
                      <h4 className="font-semibold text-gray-800">{location.location_name}</h4>
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      {(location.start_year || location.end_year) && (
                        <p>
                          Période: {location.start_year || '?'} → {location.end_year || 'Présent'}
                          {location.duration_years && ` (${location.duration_years} ans)`}
                        </p>
                      )}
                      {location.latitude && location.longitude && (
                        <p className="text-xs">
                          Coordonnées: {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                        </p>
                      )}
                      {location.notes && (
                        <p className="text-xs italic">{location.notes}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2 ml-3">
                    <button
                      onClick={() => handleStartEdit(location)}
                      className="text-blue-600 hover:text-blue-700 text-sm font-semibold"
                      disabled={loading}
                    >
                      Modifier
                    </button>
                    <button
                      onClick={() => handleDelete(location.id)}
                      className="text-red-600 hover:text-red-700"
                      disabled={loading}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))
        )}
      </div>
    </div>
  );
}
