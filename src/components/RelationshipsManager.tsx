import { useState, useEffect } from 'react';
import { supabase, FamilyMember, FamilyRelationship, RelationshipType } from '../lib/supabase';
import { Users, Plus, Trash2, Save, X } from 'lucide-react';
import { createBidirectionalRelationship, deleteBidirectionalRelationship } from '../utils/relationshipUtils';

interface RelationshipsManagerProps {
  memberId: string;
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  onUpdate: () => void;
}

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

export function RelationshipsManager({ memberId, members, relationships, onUpdate }: RelationshipsManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState('');
  const [selectedType, setSelectedType] = useState<RelationshipType>('parent');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const currentMember = members.find(m => m.id === memberId);
  const selectedMemberData = members.find(m => m.id === selectedPerson);

  const allMemberRelationships = relationships.filter(
    rel => rel.person1_id === memberId || rel.person2_id === memberId
  );

  const memberRelationships = allMemberRelationships.filter((rel, index, self) => {
    const otherId = rel.person1_id === memberId ? rel.person2_id : rel.person1_id;
    return index === self.findIndex(r => {
      const otherIdInR = r.person1_id === memberId ? r.person2_id : r.person1_id;
      return otherIdInR === otherId;
    });
  });

  const getRelatedMember = (rel: FamilyRelationship): FamilyMember | undefined => {
    const otherId = rel.person1_id === memberId ? rel.person2_id : rel.person1_id;
    return members.find(m => m.id === otherId);
  };

  const getRelationshipLabel = (rel: FamilyRelationship): string => {
    const label = RELATIONSHIP_LABELS[rel.relationship_type];
    if (rel.relationship_type === 'parent') {
      return rel.person1_id === memberId ? 'Enfant de' : 'Parent de';
    }
    if (rel.relationship_type === 'child') {
      return rel.person1_id === memberId ? 'Parent de' : 'Enfant de';
    }
    if (rel.relationship_type === 'aunt_uncle') {
      return rel.person1_id === memberId ? 'Neveu/Nièce de' : 'Oncle/Tante de';
    }
    if (rel.relationship_type === 'nephew_niece') {
      return rel.person1_id === memberId ? 'Oncle/Tante de' : 'Neveu/Nièce de';
    }
    if (rel.relationship_type === 'godparent') {
      return rel.person1_id === memberId ? 'Filleul(e) de' : 'Parrain/Marraine de';
    }
    return label;
  };

  const handleAdd = async () => {
    if (!selectedPerson) {
      setError('Veuillez sélectionner une personne');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await createBidirectionalRelationship(
        memberId,
        selectedPerson,
        selectedType
      );

      if (!result.success) {
        throw new Error(result.error || 'Erreur lors de la création de la relation');
      }

      onUpdate();
      setIsAdding(false);
      setSelectedPerson('');
      setSelectedType('parent');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l\'ajout');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (rel: FamilyRelationship) => {
    if (!confirm('Voulez-vous vraiment supprimer ce lien ? La relation inverse sera également supprimée.')) return;

    setLoading(true);
    try {
      const result = await deleteBidirectionalRelationship(
        rel.person1_id,
        rel.person2_id
      );

      if (!result.success) {
        throw new Error(result.error || 'Erreur lors de la suppression');
      }

      onUpdate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la suppression');
    } finally {
      setLoading(false);
    }
  };

  const availableMembers = members.filter(m => {
    if (m.id === memberId) return false;

    const alreadyLinked = memberRelationships.some(rel => {
      const otherId = rel.person1_id === memberId ? rel.person2_id : rel.person1_id;
      return otherId === m.id;
    });

    return !alreadyLinked;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
          <Users size={20} className="text-blue-600" />
          Liens familiaux
        </h3>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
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

      {isAdding && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3">
          <p className="text-xs text-gray-600 mb-3 bg-blue-50 border border-blue-200 rounded p-2">
            💡 La relation inverse sera automatiquement créée
          </p>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Type de lien</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as RelationshipType)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            >
              {Object.entries(RELATIONSHIP_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Personne <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedPerson}
              onChange={(e) => setSelectedPerson(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
            >
              <option value="">Sélectionnez une personne</option>
              {availableMembers.map(member => (
                <option key={member.id} value={member.id}>
                  {member.first_name} {member.last_name}
                </option>
              ))}
            </select>
          </div>

          {currentMember && selectedMemberData && (
            <div className="bg-blue-50 border border-blue-300 rounded p-2 text-sm">
              <p className="text-gray-700">
                <span className="font-semibold text-blue-600">{currentMember.first_name} {currentMember.last_name}</span>
                {' '}{RELATIONSHIP_LABELS[selectedType]}{' '}
                <span className="font-semibold text-blue-600">{selectedMemberData.first_name} {selectedMemberData.last_name}</span>
              </p>
            </div>
          )}

          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setError('');
                setSelectedPerson('');
                setSelectedType('parent');
              }}
              className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 text-sm font-semibold"
              disabled={loading}
            >
              <X size={16} className="inline mr-1" />
              Annuler
            </button>
            <button
              type="button"
              onClick={handleAdd}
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
        {memberRelationships.length === 0 ? (
          <p className="text-sm text-gray-500 italic">Aucun lien enregistré</p>
        ) : (
          memberRelationships.map((rel) => {
            const relatedMember = getRelatedMember(rel);
            if (!relatedMember) return null;

            return (
              <div
                key={rel.id}
                className="bg-white border border-gray-200 rounded-lg p-3 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-semibold">
                        {getRelationshipLabel(rel)}
                      </span>
                      <span className="font-semibold text-gray-800">
                        {relatedMember.first_name} {relatedMember.last_name}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(rel)}
                    className="text-red-600 hover:text-red-700"
                    disabled={loading}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
