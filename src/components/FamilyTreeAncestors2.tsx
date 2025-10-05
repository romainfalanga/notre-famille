import { useState } from 'react';
import { FamilyMember, FamilyRelationship, FamilyHistory, MemberNote } from '../lib/supabase';
import { AncestorNode, buildAncestorTree } from '../utils/ancestorBuilder';
import { User, X, MapPin, Calendar, Users, MessageSquare, BookOpen, ChevronDown, ChevronUp, CreditCard as Edit, Plus } from 'lucide-react';
import { getAncestorFamilyNames } from '../utils/ancestorUtils';
import { AddMemberNoteForm } from './AddMemberNoteForm';

interface FamilyTreeAncestors2Props {
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  histories: FamilyHistory[];
  memberNotes?: MemberNote[];
  focusedMemberId: string | null;
  onMemberClick?: (member: FamilyMember) => void;
  editMode?: boolean;
  onEditMemberSelect?: (member: FamilyMember) => void;
  onNotesUpdate?: () => void;
}

export default function FamilyTreeAncestors2({
  members,
  relationships,
  histories,
  memberNotes = [],
  focusedMemberId,
  onMemberClick,
  editMode,
  onEditMemberSelect,
  onNotesUpdate,
}: FamilyTreeAncestors2Props) {
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [photoModalMember, setPhotoModalMember] = useState<FamilyMember | null>(null);
  const [expandedAncestorHistories, setExpandedAncestorHistories] = useState<Set<string>>(new Set());
  const [showAddNoteForm, setShowAddNoteForm] = useState(false);

  if (!focusedMemberId) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-gray-500">
          <User size={48} className="mx-auto mb-4 opacity-50" />
          <p className="text-lg">Sélectionnez un membre pour voir ses ancêtres</p>
        </div>
      </div>
    );
  }

  const ancestorTree = buildAncestorTree(focusedMemberId, members, relationships);

  if (!ancestorTree) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center text-gray-500">
          <p className="text-lg">Impossible de construire l'arbre des ancêtres</p>
        </div>
      </div>
    );
  }

  const handleMemberCardClick = (member: FamilyMember) => {
    setSelectedMember(member);
    if (onMemberClick) {
      onMemberClick(member);
    }
  };

  const handlePhotoClick = (member: FamilyMember) => {
    setPhotoModalMember(member);
  };

  const getParents = (memberId: string): FamilyMember[] => {
    const parentRels = relationships.filter(
      r => (r.relationship_type === 'parent' && r.person2_id === memberId) ||
           (r.relationship_type === 'child' && r.person1_id === memberId)
    );
    const parentIds = parentRels.map(r =>
      r.relationship_type === 'parent' ? r.person1_id : r.person2_id
    );
    const uniqueParentIds = [...new Set(parentIds)];
    return members.filter(m => uniqueParentIds.includes(m.id));
  };

  const getChildren = (memberId: string): FamilyMember[] => {
    const childRels = relationships.filter(
      r => (r.relationship_type === 'parent' && r.person1_id === memberId) ||
           (r.relationship_type === 'child' && r.person2_id === memberId)
    );
    const childIds = childRels.map(r =>
      r.relationship_type === 'parent' ? r.person2_id : r.person1_id
    );
    const uniqueChildIds = [...new Set(childIds)];
    return members.filter(m => uniqueChildIds.includes(m.id));
  };

  const getCoParents = (memberId: string): FamilyMember[] => {
    const myChildren = getChildren(memberId);
    const coParents: FamilyMember[] = [];

    myChildren.forEach(child => {
      const childParents = getParents(child.id);
      childParents.forEach(parent => {
        if (parent.id !== memberId && !coParents.find(cp => cp.id === parent.id)) {
          coParents.push(parent);
        }
      });
    });

    return coParents;
  };

  const getSpouses = (memberId: string): FamilyMember[] => {
    const spouseRels = relationships.filter(
      r => r.relationship_type === 'spouse' &&
           (r.person1_id === memberId || r.person2_id === memberId)
    );
    const spouseIds = spouseRels.map(r =>
      r.person1_id === memberId ? r.person2_id : r.person1_id
    );
    return members.filter(m => spouseIds.includes(m.id));
  };

  const getSpousesAndCoParents = (memberId: string): FamilyMember[] => {
    const officialSpouses = getSpouses(memberId);
    const coParents = getCoParents(memberId);

    const allPartners = [...officialSpouses];
    coParents.forEach(coParent => {
      if (!allPartners.find(p => p.id === coParent.id)) {
        allPartners.push(coParent);
      }
    });

    return allPartners;
  };

  const getSiblings = (memberId: string): FamilyMember[] => {
    const siblings: FamilyMember[] = [];

    const siblingRels = relationships.filter(
      r => r.relationship_type === 'sibling' &&
           (r.person1_id === memberId || r.person2_id === memberId)
    );
    const directSiblingIds = siblingRels.map(r =>
      r.person1_id === memberId ? r.person2_id : r.person1_id
    );
    directSiblingIds.forEach(id => {
      const sibling = members.find(m => m.id === id);
      if (sibling && !siblings.find(s => s.id === sibling.id)) {
        siblings.push(sibling);
      }
    });

    const memberParents = getParents(memberId);
    memberParents.forEach(parent => {
      const children = getChildren(parent.id);
      children.forEach(child => {
        if (child.id !== memberId && !siblings.find(s => s.id === child.id)) {
          siblings.push(child);
        }
      });
    });

    return siblings;
  };

  const getCousins = (memberId: string): FamilyMember[] => {
    const cousins: FamilyMember[] = [];
    const memberParents = getParents(memberId);

    memberParents.forEach(parent => {
      const auntsUncles = getSiblings(parent.id);
      auntsUncles.forEach(auntUncle => {
        const auntUncleChildren = getChildren(auntUncle.id);
        auntUncleChildren.forEach(cousin => {
          if (!cousins.find(c => c.id === cousin.id)) {
            cousins.push(cousin);
          }
        });
      });
    });

    return cousins;
  };

  const renderMemberCard = (member: FamilyMember) => {
    const isAlive = !member.death_date;
    const memberParents = getParents(member.id);
    const memberChildren = getChildren(member.id);
    const memberSpouses = getSpousesAndCoParents(member.id);
    const memberSiblings = getSiblings(member.id);
    const memberCousins = getCousins(member.id);

    const officialSpouseRels = relationships.filter(
      r => r.relationship_type === 'spouse' &&
           (r.person1_id === member.id || r.person2_id === member.id)
    );
    const officialSpouseIds = officialSpouseRels.map(r =>
      r.person1_id === member.id ? r.person2_id : r.person1_id
    );

    return (
      <div
        onClick={() => handleMemberCardClick(member)}
        className={`
          relative px-2 py-2 rounded-md border min-w-[180px] max-w-[180px]
          transition-all duration-200 hover:shadow-md cursor-pointer
          ${isAlive ? 'bg-blue-50 border-blue-400' : 'bg-gray-50 border-gray-400'}
          ${selectedMember?.id === member.id ? 'ring-2 ring-amber-300' : ''}
        `}
      >
        <div className="flex flex-col items-center gap-1">
          {member.photo_url && (
            <div className="relative">
              <img
                src={member.photo_url}
                alt={`${member.first_name} ${member.last_name}`}
                className="w-12 h-12 object-cover rounded-full border border-white shadow-sm"
              />
            </div>
          )}

          <div className="flex flex-col items-center">
            <div className="flex flex-col items-center gap-0.5">
              {!member.photo_url && (
                <User size={14} className={isAlive ? 'text-blue-600' : 'text-gray-600'} />
              )}
              <span className="font-semibold text-xs leading-tight">
                {member.first_name}
              </span>
              <span className="font-semibold text-xs leading-tight">
                {member.last_name}
              </span>
              <span className="mt-0.5 px-1.5 py-0.5 bg-blue-500 text-white text-[10px] rounded-full font-bold hover:bg-blue-600 transition-colors">
                Appuyer pour voir les détails
              </span>
            </div>
            {member.birth_date && (
              <div className="text-[10px] text-gray-600 mt-0.5">
                {new Date(member.birth_date).getFullYear()}
                {member.death_date && ` - ${new Date(member.death_date).getFullYear()}`}
              </div>
            )}
            {(member.current_location || member.death_date) && (
              <div className="text-[9px] text-gray-500 mt-0.5 flex items-center gap-0.5">
                <MapPin size={9} />
                {member.death_date ? `† ${member.current_location || 'Décédé'}` : member.current_location}
              </div>
            )}
          </div>
        </div>

        {(memberParents.length > 0 || memberSpouses.length > 0 || memberSiblings.length > 0 || memberCousins.length > 0 || memberChildren.length > 0) && (
          <div className="border-t border-gray-300 mt-2 pt-2">
            {memberParents.length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Parents</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberParents.map(parent => (
                    <button
                      key={parent.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberCardClick(parent);
                      }}
                      className="hover:scale-110 transition-transform relative"
                      title={`${parent.first_name} ${parent.last_name} (Parent)`}
                    >
                      {parent.photo_url ? (
                        <img
                          src={parent.photo_url}
                          alt={`${parent.first_name} ${parent.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border-2 border-green-400 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border-2 border-green-400 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {officialSpouseIds.length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Conjoints</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberSpouses.filter(spouse => officialSpouseIds.includes(spouse.id)).map(spouse => (
                    <button
                      key={spouse.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberCardClick(spouse);
                      }}
                      className="hover:scale-110 transition-transform relative"
                      title={`${spouse.first_name} ${spouse.last_name} (Conjoint)`}
                    >
                      {spouse.photo_url ? (
                        <img
                          src={spouse.photo_url}
                          alt={`${spouse.first_name} ${spouse.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border-2 border-red-400 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border-2 border-red-400 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberSiblings.length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Frères & Sœurs</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberSiblings.map(sibling => (
                    <button
                      key={sibling.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberCardClick(sibling);
                      }}
                      className="hover:scale-110 transition-transform relative"
                      title={`${sibling.first_name} ${sibling.last_name}`}
                    >
                      {sibling.photo_url ? (
                        <img
                          src={sibling.photo_url}
                          alt={`${sibling.first_name} ${sibling.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border-2 border-yellow-400 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border-2 border-yellow-400 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberCousins.length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Cousins</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberCousins.map(cousin => (
                    <button
                      key={cousin.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberCardClick(cousin);
                      }}
                      className="hover:scale-110 transition-transform relative"
                      title={`${cousin.first_name} ${cousin.last_name} (Cousin)`}
                    >
                      {cousin.photo_url ? (
                        <img
                          src={cousin.photo_url}
                          alt={`${cousin.first_name} ${cousin.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border-2 border-orange-400 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border-2 border-orange-400 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberSpouses.filter(spouse => !officialSpouseIds.includes(spouse.id)).length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Co-parents</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberSpouses.filter(spouse => !officialSpouseIds.includes(spouse.id)).map(spouse => (
                    <button
                      key={spouse.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberCardClick(spouse);
                      }}
                      className="hover:scale-110 transition-transform relative"
                      title={`${spouse.first_name} ${spouse.last_name} (Co-parent)`}
                    >
                      {spouse.photo_url ? (
                        <img
                          src={spouse.photo_url}
                          alt={`${spouse.first_name} ${spouse.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border-2 border-teal-400 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border-2 border-teal-400 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberChildren.length > 0 && (
              <div>
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Enfants</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberChildren.map(child => (
                    <button
                      key={child.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberCardClick(child);
                      }}
                      className="hover:scale-110 transition-transform relative"
                      title={`${child.first_name} ${child.last_name}`}
                    >
                      {child.photo_url ? (
                        <img
                          src={child.photo_url}
                          alt={`${child.first_name} ${child.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border-2 border-blue-400 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border-2 border-blue-400 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderAncestorNode = (node: AncestorNode | null): JSX.Element | null => {
    if (!node) return null;

    const hasFather = node.father !== null;
    const hasMother = node.mother !== null;
    const hasParents = hasFather || hasMother;

    return (
      <div className="flex flex-col items-center">
        {hasParents && (
          <div className="flex flex-col items-center mb-4">
            <div className="flex gap-8 relative items-end">
              {(hasFather || hasMother) && (
                <div className="absolute left-0 right-0 h-0.5 bg-gray-300"
                     style={{ bottom: '0' }} />
              )}

              {hasFather && (
                <div className="flex flex-col items-center">
                  {renderAncestorNode(node.father)}
                  <div className="h-12 w-0.5 bg-gray-300" />
                </div>
              )}

              {hasMother && (
                <div className="flex flex-col items-center">
                  {renderAncestorNode(node.mother)}
                  <div className="h-12 w-0.5 bg-gray-300" />
                </div>
              )}
            </div>
          </div>
        )}

        {hasParents && (
          <div className="h-12 w-0.5 bg-gray-300 mb-4" />
        )}

        {renderMemberCard(node.member)}
      </div>
    );
  };

  return (
    <div className="relative h-full flex">
      <div className="flex-1 overflow-auto bg-gradient-to-br from-slate-50 to-gray-100">
        <div className="flex flex-col items-center justify-start min-h-full p-8 pt-16">
          <div className="bg-white rounded-xl shadow-lg px-6 py-3 mb-12">
            <p className="text-base font-semibold text-gray-700 text-center">
              Ancêtres de {ancestorTree.member.first_name} {ancestorTree.member.last_name}
            </p>
          </div>

          {renderAncestorNode(ancestorTree)}
        </div>
      </div>

      {selectedMember && (
        <div className="w-96 bg-white border-l border-gray-200 p-6 overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-800">Détails</h3>
            <button
              onClick={() => setSelectedMember(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex gap-2 mb-4">
            {onEditMemberSelect && (
              <button
                onClick={() => onEditMemberSelect(selectedMember)}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                <Edit size={16} />
                Modifier
              </button>
            )}
            {onNotesUpdate && (
              <button
                onClick={() => setShowAddNoteForm(true)}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                <Plus size={16} />
                Modifier son histoire
              </button>
            )}
          </div>

          <div className="space-y-4">
            {selectedMember.photo_url && (
              <div className="flex justify-center">
                <button
                  onClick={() => handlePhotoClick(selectedMember)}
                  className="hover:scale-105 transition-transform"
                >
                  <img
                    src={selectedMember.photo_url}
                    alt={`${selectedMember.first_name} ${selectedMember.last_name}`}
                    className="w-40 h-40 object-cover rounded-lg border-2 border-gray-300 shadow-md cursor-pointer"
                  />
                </button>
              </div>
            )}

            <div>
              <label className="text-sm font-semibold text-gray-500 uppercase">Nom complet</label>
              <p className="text-lg font-semibold text-gray-800">
                {selectedMember.first_name} {selectedMember.last_name}
              </p>
            </div>

            {selectedMember.birth_date && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                  <Calendar size={14} />
                  Date de naissance
                </label>
                <p className="text-gray-700">
                  {new Date(selectedMember.birth_date).toLocaleDateString('fr-FR')}
                </p>
              </div>
            )}

            {selectedMember.death_date && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                  <Calendar size={14} />
                  Date de décès
                </label>
                <p className="text-gray-700">
                  {new Date(selectedMember.death_date).toLocaleDateString('fr-FR')}
                </p>
              </div>
            )}

            {selectedMember.gender && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase">Genre</label>
                <p className="text-gray-700">
                  {selectedMember.gender === 'male' ? 'Homme' : selectedMember.gender === 'female' ? 'Femme' : 'Autre'}
                </p>
              </div>
            )}

            {selectedMember.current_location && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                  <MapPin size={14} />
                  Localisation
                </label>
                <p className="text-gray-700">{selectedMember.current_location}</p>
              </div>
            )}

            <div className="pt-4 border-t border-gray-200">
              <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1 mb-3">
                <Users size={14} />
                Relations familiales
              </label>

              {(() => {
                const memberParents = getParents(selectedMember.id);
                const memberChildren = getChildren(selectedMember.id);
                const memberSpouses = getSpousesAndCoParents(selectedMember.id);
                const memberSiblings = getSiblings(selectedMember.id);

                const officialSpouses = getSpouses(selectedMember.id);
                const coParents = memberSpouses.filter(spouse => !officialSpouses.find(os => os.id === spouse.id));

                return (
                  <div className="space-y-3">
                    {officialSpouses.length > 0 && (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <h4 className="font-semibold text-red-900 text-sm mb-3">
                          {officialSpouses.length > 1 ? 'Conjoints' : 'Conjoint'} ({officialSpouses.length})
                        </h4>
                        <div className="space-y-2">
                          {officialSpouses.map(spouse => (
                            <button
                              key={spouse.id}
                              onClick={() => handleMemberCardClick(spouse)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-red-100 rounded-lg transition-colors text-left"
                            >
                              {spouse.photo_url ? (
                                <img
                                  src={spouse.photo_url}
                                  alt={`${spouse.first_name} ${spouse.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {spouse.first_name} {spouse.last_name}
                                </p>
                                {spouse.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(spouse.birth_date).getFullYear()}
                                    {spouse.death_date && ` - Décédé(e) en ${new Date(spouse.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {coParents.length > 0 && (
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                        <h4 className="font-semibold text-purple-900 text-sm mb-3">
                          Co-parents ({coParents.length})
                        </h4>
                        <div className="space-y-2">
                          {coParents.map(coParent => (
                            <button
                              key={coParent.id}
                              onClick={() => handleMemberCardClick(coParent)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-purple-100 rounded-lg transition-colors text-left"
                            >
                              {coParent.photo_url ? (
                                <img
                                  src={coParent.photo_url}
                                  alt={`${coParent.first_name} ${coParent.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {coParent.first_name} {coParent.last_name}
                                </p>
                                {coParent.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(coParent.birth_date).getFullYear()}
                                    {coParent.death_date && ` - Décédé(e) en ${new Date(coParent.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberParents.length > 0 && (
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <h4 className="font-semibold text-green-900 text-sm mb-3">
                          Parents ({memberParents.length})
                        </h4>
                        <div className="space-y-2">
                          {memberParents.map(parent => (
                            <button
                              key={parent.id}
                              onClick={() => handleMemberCardClick(parent)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-green-100 rounded-lg transition-colors text-left"
                            >
                              {parent.photo_url ? (
                                <img
                                  src={parent.photo_url}
                                  alt={`${parent.first_name} ${parent.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {parent.first_name} {parent.last_name}
                                </p>
                                <p className="text-xs text-gray-600">
                                  {parent.gender === 'male' ? 'Père' : parent.gender === 'female' ? 'Mère' : 'Parent'}
                                </p>
                                {parent.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(parent.birth_date).getFullYear()}
                                    {parent.death_date && ` - Décédé(e) en ${new Date(parent.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberSiblings.length > 0 && (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                        <h4 className="font-semibold text-yellow-900 text-sm mb-3">
                          Frères et sœurs ({memberSiblings.length})
                        </h4>
                        <div className="space-y-2">
                          {memberSiblings.map(sibling => (
                            <button
                              key={sibling.id}
                              onClick={() => handleMemberCardClick(sibling)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-yellow-100 rounded-lg transition-colors text-left"
                            >
                              {sibling.photo_url ? (
                                <img
                                  src={sibling.photo_url}
                                  alt={`${sibling.first_name} ${sibling.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {sibling.first_name} {sibling.last_name}
                                </p>
                                {sibling.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(sibling.birth_date).getFullYear()}
                                    {sibling.death_date && ` - Décédé(e) en ${new Date(sibling.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberChildren.length > 0 && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 text-sm mb-3">
                          Enfants ({memberChildren.length})
                        </h4>
                        <div className="space-y-2">
                          {memberChildren.map(child => (
                            <button
                              key={child.id}
                              onClick={() => handleMemberCardClick(child)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-blue-100 rounded-lg transition-colors text-left"
                            >
                              {child.photo_url ? (
                                <img
                                  src={child.photo_url}
                                  alt={`${child.first_name} ${child.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {child.first_name} {child.last_name}
                                </p>
                                {child.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(child.birth_date).getFullYear()}
                                    {child.death_date && ` - Décédé(e) en ${new Date(child.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberParents.length === 0 && memberChildren.length === 0 && memberSpouses.length === 0 && memberSiblings.length === 0 && (
                      <div className="text-center text-gray-500 text-sm py-4">
                        Aucune relation enregistrée
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="pt-4 border-t border-gray-200">
              <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1 mb-3">
                <MessageSquare size={14} />
                Son Histoire
              </label>

              {(() => {
                const notesAboutMember = memberNotes.filter(note => note.about_member_id === selectedMember.id);

                if (notesAboutMember.length === 0) {
                  return (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <p className="text-gray-500 text-sm italic">
                        Aucune histoire enregistrée
                      </p>
                    </div>
                  );
                }

                const sortedNotes = [...notesAboutMember].sort((a, b) => {
                  return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
                });

                return (
                  <div className="space-y-3 mb-4">
                    {sortedNotes.map(note => {
                      return (
                        <div key={note.id} className="bg-gradient-to-br from-blue-50 to-sky-50 border border-blue-200 rounded-lg p-4">
                          <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                            {note.note_text}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="pt-4 border-t border-gray-200">
              <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1 mb-3">
                <BookOpen size={14} />
                Histoire familiale
              </label>

              {(() => {
                const primaryHistory = histories.find(h => h.family_name === selectedMember.last_name);
                const ancestorFamilies = getAncestorFamilyNames(selectedMember.id, members, relationships);
                const ancestorHistories = ancestorFamilies
                  .map(af => ({
                    ...af,
                    history: histories.find(h => h.family_name === af.familyName)
                  }))
                  .filter(af => af.history);

                return (
                  <div className="space-y-4">
                    {primaryHistory ? (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <h4 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                          <BookOpen size={16} />
                          Famille {selectedMember.last_name}
                        </h4>
                        <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                          {primaryHistory.history_text}
                        </p>
                      </div>
                    ) : (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                        <p className="text-gray-500 text-sm italic">
                          Aucune histoire enregistrée pour la famille {selectedMember.last_name}
                        </p>
                      </div>
                    )}

                    {ancestorHistories.length > 0 && (
                      <div>
                        <h4 className="font-semibold text-gray-700 text-sm mb-2">
                          Histoires des familles ancestrales
                        </h4>
                        <div className="space-y-2">
                          {ancestorHistories.map(({ familyName, history, generation }) => {
                            const isExpanded = expandedAncestorHistories.has(familyName);
                            return (
                              <div key={familyName} className="border border-gray-200 rounded-lg overflow-hidden">
                                <button
                                  onClick={() => {
                                    const newExpanded = new Set(expandedAncestorHistories);
                                    if (isExpanded) {
                                      newExpanded.delete(familyName);
                                    } else {
                                      newExpanded.add(familyName);
                                    }
                                    setExpandedAncestorHistories(newExpanded);
                                  }}
                                  className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
                                >
                                  <div className="flex items-center gap-2">
                                    <BookOpen size={14} className="text-gray-600" />
                                    <span className="font-semibold text-gray-800">Famille {familyName}</span>
                                    <span className="text-xs text-gray-500">({generation === 1 ? 'parents' : `${generation}e génération`})</span>
                                  </div>
                                  {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                </button>
                                {isExpanded && history && (
                                  <div className="p-3 bg-white">
                                    <p className="text-gray-700 text-sm whitespace-pre-wrap leading-relaxed">
                                      {history.history_text}
                                    </p>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {photoModalMember && (
        <div
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4"
          onClick={() => setPhotoModalMember(null)}
        >
          <div className="relative max-w-4xl max-h-full">
            <button
              onClick={() => setPhotoModalMember(null)}
              className="absolute -top-10 right-0 text-white hover:text-gray-300"
            >
              <X size={32} />
            </button>
            <img
              src={photoModalMember.photo_url!}
              alt={`${photoModalMember.first_name} ${photoModalMember.last_name}`}
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
            />
          </div>
        </div>
      )}

      {showAddNoteForm && selectedMember && onNotesUpdate && (
        <AddMemberNoteForm
          onClose={() => setShowAddNoteForm(false)}
          onSuccess={() => {
            setShowAddNoteForm(false);
            onNotesUpdate();
          }}
          aboutMember={selectedMember}
          members={members}
        />
      )}
    </div>
  );
}
