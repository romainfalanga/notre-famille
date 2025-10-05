import { useState } from 'react';
import { supabase, FamilyMember, MigrationLocation, RelationshipType } from '../lib/supabase';
import { UserPlus, X } from 'lucide-react';
import { LocationsManager } from './LocationsManager';
import { PhotoUpload } from './PhotoUpload';
import { createBidirectionalRelationship } from '../utils/relationshipUtils';

interface AddMemberFormProps {
  onClose: () => void;
  onSuccess: () => void;
  members: FamilyMember[];
  locations: MigrationLocation[];
}

export function AddMemberForm({ onClose, onSuccess, members, locations }: AddMemberFormProps) {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    birth_date: '',
    death_date: '',
    gender: '' as '' | 'male' | 'female' | 'other',
    photo_url: '',
    notes: '',
  });

  const [relationships, setRelationships] = useState<Array<{ person_id: string; type: RelationshipType }>>([]);

  const RELATIONSHIP_LABELS: Record<RelationshipType, string> = {
    parent: 'est le parent de',
    child: 'est l\'enfant de',
    spouse: 'est le conjoint de',
    sibling: 'est le frère/sœur de',
    cousin: 'est le cousin de',
    aunt_uncle: 'est l\'oncle/tante de',
    nephew_niece: 'est le neveu/nièce de',
    godparent: 'est le parrain/marraine de',
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [newMemberId, setNewMemberId] = useState<string | null>(null);
  const [step, setStep] = useState<'info' | 'locations'>('info');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const { data: newMember, error: memberError } = await supabase
        .from('family_members')
        .insert([{
          first_name: formData.first_name,
          last_name: formData.last_name,
          birth_date: formData.birth_date || null,
          death_date: formData.death_date || null,
          gender: formData.gender || null,
          photo_url: formData.photo_url || null,
          notes: formData.notes || null,
        }])
        .select()
        .single();

      if (memberError) throw memberError;

      if (relationships.length > 0 && newMember) {
        for (const rel of relationships) {
          const result = await createBidirectionalRelationship(
            newMember.id,
            rel.person_id,
            rel.type
          );

          if (!result.success) {
            throw new Error(result.error || 'Erreur lors de la création de la relation');
          }
        }
      }

      setNewMemberId(newMember.id);
      setStep('locations');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l\'ajout');
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = () => {
    onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[80] p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserPlus size={24} className="text-blue-600" />
            <h2 className="text-xl font-bold text-gray-800">
              Ajouter un membre {step === 'locations' && '- Lieux de vie'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={24} />
          </button>
        </div>

        {step === 'info' ? (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Prénom <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Nom <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Liens familiaux
            </label>
            <div className="space-y-3">
              {relationships.map((rel, index) => {
                const selectedMember = members.find(m => m.id === rel.person_id);
                return (
                  <div key={index} className="space-y-1">
                    <div className="flex gap-2 items-start">
                      <div className="flex-1 flex items-center gap-2 text-sm">
                        <span className="font-semibold text-blue-600">{formData.first_name || 'Cette personne'}</span>
                        <select
                          value={rel.type}
                          onChange={(e) => {
                            const newRels = [...relationships];
                            newRels[index].type = e.target.value as RelationshipType;
                            setRelationships(newRels);
                          }}
                          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        >
                          {Object.entries(RELATIONSHIP_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>{label}</option>
                          ))}
                        </select>
                        <select
                          value={rel.person_id}
                          onChange={(e) => {
                            const newRels = [...relationships];
                            newRels[index].person_id = e.target.value;
                            setRelationships(newRels);
                          }}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        >
                          <option value="">Sélectionnez une personne</option>
                          {members
                            .filter(m => !relationships.some((r, i) => i !== index && r.person_id === m.id))
                            .map(member => (
                              <option key={member.id} value={member.id}>
                                {member.first_name} {member.last_name}
                              </option>
                            ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRelationships(relationships.filter((_, i) => i !== index))}
                        className="px-3 py-2 text-red-600 hover:text-red-700 font-semibold text-sm"
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => setRelationships([...relationships, { person_id: '', type: 'parent' }])}
                className="text-blue-600 hover:text-blue-700 text-sm font-semibold"
              >
                + Ajouter un lien
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Date de naissance
              </label>
              <input
                type="date"
                value={formData.birth_date}
                onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Date de décès
              </label>
              <input
                type="date"
                value={formData.death_date}
                onChange={(e) => setFormData({ ...formData, death_date: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Sexe
            </label>
            <select
              value={formData.gender}
              onChange={(e) => setFormData({ ...formData, gender: e.target.value as '' | 'male' | 'female' | 'other' })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Non spécifié</option>
              <option value="male">Homme</option>
              <option value="female">Femme</option>
              <option value="other">Autre</option>
            </select>
          </div>

          <PhotoUpload
            currentPhotoUrl={formData.photo_url}
            onPhotoChange={(photoUrl) => setFormData({ ...formData, photo_url: photoUrl })}
          />

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Son Histoire
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
              placeholder="Écrivez l'histoire de cette personne..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-semibold"
              >
                {loading ? 'Ajout en cours...' : 'Suivant'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Annuler
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-4">
            <div className="bg-blue-50 border border-blue-200 text-blue-700 px-4 py-3 rounded-lg mb-4">
              <p className="text-sm">
                Membre ajouté avec succès! Vous pouvez maintenant ajouter les lieux où cette personne a vécu.
              </p>
            </div>

            {newMemberId && (
              <LocationsManager
                memberId={newMemberId}
                locations={locations}
                onUpdate={onSuccess}
              />
            )}

            <div className="flex gap-3 pt-4 border-t border-gray-200">
              <button
                type="button"
                onClick={handleFinish}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 font-semibold"
              >
                Terminer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
