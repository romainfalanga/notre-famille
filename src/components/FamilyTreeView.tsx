import { useState, useEffect } from 'react';
import { FamilyMember, FamilyRelationship, FamilyHistory, MigrationLocation } from '../lib/supabase';
import { User, Calendar, MapPin, Info, Search, BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { buildFocusedTree, TreeNode } from '../utils/treeBuilder';
import { getAncestorFamilyNames } from '../utils/ancestorUtils';

interface FamilyTreeViewProps {
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  histories: FamilyHistory[];
  locations?: MigrationLocation[];
  focusedMemberId?: string | null;
  onMemberClick?: (member: FamilyMember) => void;
  editMode?: boolean;
  onEditMemberSelect?: (member: FamilyMember) => void;
}

export function FamilyTreeView({ members, relationships, histories, locations = [], focusedMemberId, onMemberClick, editMode, onEditMemberSelect }: FamilyTreeViewProps) {
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [treeData, setTreeData] = useState<TreeNode[]>([]);
  const [expandedAncestorHistories, setExpandedAncestorHistories] = useState<Set<string>>(new Set());

  useEffect(() => {
    const tree = buildFocusedTree(members, relationships, focusedMemberId || undefined);
    setTreeData(tree);
  }, [members, relationships, focusedMemberId]);

  const getParents = (memberId: string): FamilyMember[] => {
    const parentRels = relationships.filter(
      r => (r.relationship_type === 'parent' && r.person2_id === memberId) ||
           (r.relationship_type === 'child' && r.person1_id === memberId)
    );
    const parentIds = parentRels.map(r =>
      r.relationship_type === 'parent' ? r.person1_id : r.person2_id
    );
    return members.filter(m => parentIds.includes(m.id));
  };

  const getChildren = (memberId: string): FamilyMember[] => {
    const childRels = relationships.filter(
      r => (r.relationship_type === 'parent' && r.person1_id === memberId) ||
           (r.relationship_type === 'child' && r.person2_id === memberId)
    );
    const childIds = childRels.map(r =>
      r.relationship_type === 'parent' ? r.person2_id : r.person1_id
    );
    return members.filter(m => childIds.includes(m.id));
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

  const handleMemberPhotoClick = (member: FamilyMember) => {
    if (onMemberClick) {
      onMemberClick(member);
    }
  };

  const renderNode = (node: TreeNode) => {
    const { member, children, spouse } = node;
    const isAlive = !member.death_date;
    const spouseAlive = spouse && !spouse.death_date;
    const isFocusedRoot = focusedMemberId === member.id;
    const memberParents = getParents(member.id);
    const memberChildren = getChildren(member.id);
    const memberSpouses = getSpouses(member.id);

    return (
      <div key={member.id} className="flex flex-col items-center mb-8">
        <div className="flex items-center gap-4">
          <div
            className={`
              relative px-6 py-4 rounded-lg border-2 min-w-[280px]
              transition-all duration-200 hover:shadow-lg
              ${editMode ? 'bg-purple-50 border-purple-400' :
                isFocusedRoot ? 'bg-amber-100 border-amber-500 shadow-xl ring-4 ring-amber-300' :
                isAlive ? 'bg-blue-50 border-blue-400' : 'bg-gray-50 border-gray-400'}
              ${selectedMember?.id === member.id && !isFocusedRoot && !editMode ? 'ring-4 ring-blue-300' : ''}
            `}
          >
            <button
              onClick={() => {
                if (editMode && onEditMemberSelect) {
                  onEditMemberSelect(member);
                } else {
                  setSelectedMember(member);
                  if (onMemberClick) {
                    onMemberClick(member);
                  }
                }
              }}
              className="w-full text-left"
            >
              <div className="flex items-start gap-3 mb-3">
                {member.photo_url && (
                  <img
                    src={member.photo_url}
                    alt={`${member.first_name} ${member.last_name}`}
                    className="w-16 h-16 object-cover rounded-full border-2 border-white shadow-md"
                  />
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {!member.photo_url && (
                      <User size={18} className={isFocusedRoot ? 'text-amber-700' : isAlive ? 'text-blue-600' : 'text-gray-600'} />
                    )}
                    <span className="font-semibold text-lg">
                      {member.first_name} {member.last_name}
                    </span>
                    {isFocusedRoot && (
                      <span className="ml-2 px-2 py-0.5 bg-amber-500 text-white text-xs rounded-full font-bold">Détails</span>
                    )}
                  </div>
                  {member.birth_date && (
                    <div className="text-sm text-gray-600 flex items-center gap-1">
                      <Calendar size={14} />
                      {new Date(member.birth_date).getFullYear()}
                      {member.death_date && ` - ${new Date(member.death_date).getFullYear()}`}
                    </div>
                  )}
                  {member.current_location && (
                    <div className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                      <MapPin size={14} />
                      {member.current_location}
                    </div>
                  )}
                </div>
              </div>
            </button>

            {memberSpouses.length > 0 && (
              <div className="border-t border-gray-300 pt-3 mt-3">
                <p className="text-xs font-semibold text-gray-600 mb-2">CONJOINTS/MARIÉS</p>
                <div className="flex gap-2 flex-wrap">
                  {memberSpouses.map(spouseMember => (
                    <button
                      key={spouseMember.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(spouseMember);
                      }}
                      className="group relative hover:scale-110 transition-transform"
                      title={`${spouseMember.first_name} ${spouseMember.last_name}`}
                    >
                      {spouseMember.photo_url ? (
                        <img
                          src={spouseMember.photo_url}
                          alt={`${spouseMember.first_name} ${spouseMember.last_name}`}
                          className="w-10 h-10 object-cover rounded-full border-2 border-white shadow-md"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-gray-300 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                          <User size={20} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberParents.length > 0 && (
              <div className="border-t border-gray-300 pt-3 mt-3">
                <p className="text-xs font-semibold text-gray-600 mb-2">PARENTS</p>
                <div className="flex gap-2 flex-wrap">
                  {memberParents.map(parent => (
                    <button
                      key={parent.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(parent);
                      }}
                      className="group relative hover:scale-110 transition-transform"
                      title={`${parent.first_name} ${parent.last_name}`}
                    >
                      {parent.photo_url ? (
                        <img
                          src={parent.photo_url}
                          alt={`${parent.first_name} ${parent.last_name}`}
                          className="w-10 h-10 object-cover rounded-full border-2 border-white shadow-md"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-gray-300 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                          <User size={20} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberChildren.length > 0 && (
              <div className="border-t border-gray-300 pt-3 mt-3">
                <p className="text-xs font-semibold text-gray-600 mb-2">ENFANTS</p>
                <div className="flex gap-2 flex-wrap">
                  {memberChildren.map(child => (
                    <button
                      key={child.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(child);
                      }}
                      className="group relative hover:scale-110 transition-transform"
                      title={`${child.first_name} ${child.last_name}`}
                    >
                      {child.photo_url ? (
                        <img
                          src={child.photo_url}
                          alt={`${child.first_name} ${child.last_name}`}
                          className="w-10 h-10 object-cover rounded-full border-2 border-white shadow-md"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-gray-300 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                          <User size={20} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {spouse && (
            <>
              <div className="text-2xl text-gray-400 font-bold">+</div>
              <div
                className={`
                  relative px-6 py-4 rounded-lg border-2 min-w-[280px]
                  transition-all duration-200 hover:shadow-lg
                  ${editMode ? 'bg-purple-50 border-purple-400' :
                    focusedMemberId === spouse.id ? 'bg-amber-100 border-amber-500 shadow-xl ring-4 ring-amber-300' :
                    spouseAlive ? 'bg-pink-50 border-pink-400' : 'bg-gray-50 border-gray-400'}
                  ${selectedMember?.id === spouse.id && focusedMemberId !== spouse.id && !editMode ? 'ring-4 ring-pink-300' : ''}
                `}
              >
                <button
                  onClick={() => {
                    if (editMode && onEditMemberSelect) {
                      onEditMemberSelect(spouse);
                    } else {
                      setSelectedMember(spouse);
                      if (onMemberClick) {
                        onMemberClick(spouse);
                      }
                    }
                  }}
                  className="w-full text-left"
                >
                  <div className="flex items-start gap-3 mb-3">
                    {spouse.photo_url && (
                      <img
                        src={spouse.photo_url}
                        alt={`${spouse.first_name} ${spouse.last_name}`}
                        className="w-16 h-16 object-cover rounded-full border-2 border-white shadow-md"
                      />
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        {!spouse.photo_url && (
                          <User size={18} className={focusedMemberId === spouse.id ? 'text-amber-700' : spouseAlive ? 'text-pink-600' : 'text-gray-600'} />
                        )}
                        <span className="font-semibold text-lg">
                          {spouse.first_name} {spouse.last_name}
                        </span>
                        {focusedMemberId === spouse.id && (
                          <span className="ml-2 px-2 py-0.5 bg-amber-500 text-white text-xs rounded-full font-bold">Détails</span>
                        )}
                      </div>
                      {spouse.birth_date && (
                        <div className="text-sm text-gray-600 flex items-center gap-1">
                          <Calendar size={14} />
                          {new Date(spouse.birth_date).getFullYear()}
                          {spouse.death_date && ` - ${new Date(spouse.death_date).getFullYear()}`}
                        </div>
                      )}
                      {spouse.current_location && (
                        <div className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                          <MapPin size={14} />
                          {spouse.current_location}
                        </div>
                      )}
                    </div>
                  </div>
                </button>

                {(() => {
                  const spouseParents = getParents(spouse.id);
                  const spouseChildren = getChildren(spouse.id);
                  const spouseSpouses = getSpouses(spouse.id);
                  return (
                    <>
                      {spouseSpouses.length > 0 && (
                        <div className="border-t border-gray-300 pt-3 mt-3">
                          <p className="text-xs font-semibold text-gray-600 mb-2">CONJOINTS/MARIÉS</p>
                          <div className="flex gap-2 flex-wrap">
                            {spouseSpouses.map(spouseMember => (
                              <button
                                key={spouseMember.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMemberPhotoClick(spouseMember);
                                }}
                                className="group relative hover:scale-110 transition-transform"
                                title={`${spouseMember.first_name} ${spouseMember.last_name}`}
                              >
                                {spouseMember.photo_url ? (
                                  <img
                                    src={spouseMember.photo_url}
                                    alt={`${spouseMember.first_name} ${spouseMember.last_name}`}
                                    className="w-10 h-10 object-cover rounded-full border-2 border-white shadow-md"
                                  />
                                ) : (
                                  <div className="w-10 h-10 bg-gray-300 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                                    <User size={20} className="text-gray-600" />
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {spouseParents.length > 0 && (
                        <div className="border-t border-gray-300 pt-3 mt-3">
                          <p className="text-xs font-semibold text-gray-600 mb-2">PARENTS</p>
                          <div className="flex gap-2 flex-wrap">
                            {spouseParents.map(parent => (
                              <button
                                key={parent.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMemberPhotoClick(parent);
                                }}
                                className="group relative hover:scale-110 transition-transform"
                                title={`${parent.first_name} ${parent.last_name}`}
                              >
                                {parent.photo_url ? (
                                  <img
                                    src={parent.photo_url}
                                    alt={`${parent.first_name} ${parent.last_name}`}
                                    className="w-10 h-10 object-cover rounded-full border-2 border-white shadow-md"
                                  />
                                ) : (
                                  <div className="w-10 h-10 bg-gray-300 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                                    <User size={20} className="text-gray-600" />
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {spouseChildren.length > 0 && (
                        <div className="border-t border-gray-300 pt-3 mt-3">
                          <p className="text-xs font-semibold text-gray-600 mb-2">ENFANTS</p>
                          <div className="flex gap-2 flex-wrap">
                            {spouseChildren.map(child => (
                              <button
                                key={child.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMemberPhotoClick(child);
                                }}
                                className="group relative hover:scale-110 transition-transform"
                                title={`${child.first_name} ${child.last_name}`}
                              >
                                {child.photo_url ? (
                                  <img
                                    src={child.photo_url}
                                    alt={`${child.first_name} ${child.last_name}`}
                                    className="w-10 h-10 object-cover rounded-full border-2 border-white shadow-md"
                                  />
                                ) : (
                                  <div className="w-10 h-10 bg-gray-300 rounded-full border-2 border-white shadow-md flex items-center justify-center">
                                    <User size={20} className="text-gray-600" />
                                  </div>
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </>
          )}
        </div>

        {children.length > 0 && (
          <>
            <div className="h-8 w-0.5 bg-gray-300"></div>
            <div className="flex gap-8 relative">
              {children.length > 1 && (
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-gray-300"></div>
              )}
              {children.map((child) => (
                <div key={child.member.id} className="flex flex-col items-center">
                  <div className="h-8 w-0.5 bg-gray-300"></div>
                  {renderNode(child)}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full">
      <div className="flex-1 overflow-auto p-8 bg-gradient-to-br from-slate-50 to-blue-50">
        {!focusedMemberId && members.length > 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center max-w-2xl px-4">
              <div className="bg-white rounded-2xl shadow-lg p-12 border-2 border-gray-200">
                <Search className="mx-auto mb-6 text-blue-600" size={64} strokeWidth={1.5} />
                <h2 className="text-3xl font-bold text-gray-800 mb-4">
                  Bienvenue dans votre arbre généalogique
                </h2>
                <p className="text-lg text-gray-600">
                  Utilisez la barre de recherche ci-dessus pour explorer votre famille
                </p>
              </div>
            </div>
          </div>
        ) : treeData.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-500">
              <User size={48} className="mx-auto mb-4 opacity-50" />
              <p className="text-lg">Aucun membre de la famille pour le moment</p>
              <p className="text-sm mt-2">Ajoutez des membres pour commencer</p>
            </div>
          </div>
        ) : (
          <div className="flex justify-center gap-16">
            {treeData.map((root) => renderNode(root))}
          </div>
        )}
      </div>

      {selectedMember && (
        <div className="w-96 bg-white border-l border-gray-200 p-6 overflow-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-gray-800">Détails</h3>
            <button
              onClick={() => setSelectedMember(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>

          <div className="space-y-4">
            {selectedMember.photo_url && (
              <div className="flex justify-center">
                <img
                  src={selectedMember.photo_url}
                  alt={`${selectedMember.first_name} ${selectedMember.last_name}`}
                  className="w-40 h-40 object-cover rounded-lg border-2 border-gray-300 shadow-md"
                />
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
                <label className="text-sm font-semibold text-gray-500 uppercase">Date de naissance</label>
                <p className="text-gray-800">
                  {new Date(selectedMember.birth_date).toLocaleDateString('fr-FR')}
                </p>
              </div>
            )}

            {selectedMember.death_date && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase">Date de décès</label>
                <p className="text-gray-800">
                  {new Date(selectedMember.death_date).toLocaleDateString('fr-FR')}
                </p>
              </div>
            )}

            {selectedMember.birth_place && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase">Lieu de naissance</label>
                <p className="text-gray-800">{selectedMember.birth_place}</p>
              </div>
            )}

            {selectedMember.current_location && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase">Lieu actuel</label>
                <p className="text-gray-800">{selectedMember.current_location}</p>
              </div>
            )}

            {selectedMember.notes && (
              <div>
                <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                  <Info size={14} />
                  Notes
                </label>
                <p className="text-gray-800 whitespace-pre-wrap">{selectedMember.notes}</p>
              </div>
            )}

            {(() => {
              const memberLocations = locations.filter(loc => loc.family_member_id === selectedMember.id);
              if (memberLocations.length === 0) return null;

              const sortedLocations = [...memberLocations].sort((a, b) => a.order_index - b.order_index);
              const LOCATION_TYPE_LABELS = {
                birth: 'Naissance',
                lived: 'A vécu',
                current: 'Actuel',
                death: 'Décès',
              };

              return (
                <div>
                  <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                    <MapPin size={14} />
                    Lieux de vie
                  </label>
                  <div className="space-y-2 mt-2">
                    {sortedLocations.map((loc, index) => (
                      <div key={loc.id} className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold text-gray-500">#{index + 1}</span>
                          <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full font-semibold">
                            {LOCATION_TYPE_LABELS[loc.location_type]}
                          </span>
                        </div>
                        <p className="font-semibold text-gray-800">{loc.location_name}</p>
                        {(loc.start_year || loc.end_year) && (
                          <p className="text-sm text-gray-600">
                            {loc.start_year || '?'} → {loc.end_year || 'Présent'}
                            {loc.duration_years && ` (${loc.duration_years} ans)`}
                          </p>
                        )}
                        {loc.notes && (
                          <p className="text-xs text-gray-500 mt-1 italic">{loc.notes}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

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
    </div>
  );
}
