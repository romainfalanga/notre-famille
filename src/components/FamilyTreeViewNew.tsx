import { useState, useEffect } from 'react';
import { FamilyMember, FamilyRelationship, FamilyHistory, MigrationLocation, MemberNote } from '../lib/supabase';
import { User, Calendar, MapPin, Info, Search, BookOpen, ChevronDown, ChevronUp, MessageSquare, Users, Plus } from 'lucide-react';
import { AddMemberNoteForm } from './AddMemberNoteForm';
import { buildFocusedTreeWithParents, buildFocusedTree, buildAncestorTreeFromFocused, TreeNode, FocusedTreeStructure } from '../utils/treeBuilder';
import { getAncestorFamilyNames } from '../utils/ancestorUtils';

interface FamilyTreeViewNewProps {
  members: FamilyMember[];
  relationships: FamilyRelationship[];
  histories: FamilyHistory[];
  locations?: MigrationLocation[];
  memberNotes?: MemberNote[];
  focusedMemberId?: string | null;
  viewMode?: 'descendants' | 'ancestors';
  onMemberClick?: (member: FamilyMember) => void;
  editMode?: boolean;
  onEditMemberSelect?: (member: FamilyMember) => void;
  onNotesUpdate?: () => void;
}

export function FamilyTreeViewNew({ members, relationships, histories, locations = [], memberNotes = [], focusedMemberId, viewMode = 'ancestors', onMemberClick, editMode, onEditMemberSelect, onNotesUpdate }: FamilyTreeViewNewProps) {
  const [selectedMember, setSelectedMember] = useState<FamilyMember | null>(null);
  const [treeStructure, setTreeStructure] = useState<FocusedTreeStructure | null>(null);
  const [fallbackTree, setFallbackTree] = useState<TreeNode[]>([]);
  const [ancestorTree, setAncestorTree] = useState<TreeNode | null>(null);
  const [expandedAncestorHistories, setExpandedAncestorHistories] = useState<Set<string>>(new Set());
  const [showAddNoteForm, setShowAddNoteForm] = useState(false);

  useEffect(() => {
    if (focusedMemberId) {
      if (viewMode === 'descendants') {
        const structure = buildFocusedTreeWithParents(members, relationships, focusedMemberId);
        setTreeStructure(structure);
        setAncestorTree(null);
      } else {
        const tree = buildAncestorTreeFromFocused(members, relationships, focusedMemberId);
        setAncestorTree(tree);
        setTreeStructure(null);
      }
    } else {
      const tree = buildFocusedTree(members, relationships);
      setFallbackTree(tree);
      setTreeStructure(null);
      setAncestorTree(null);
    }
  }, [members, relationships, focusedMemberId, viewMode]);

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

    const cousinRels = relationships.filter(
      r => r.relationship_type === 'cousin' &&
           (r.person1_id === memberId || r.person2_id === memberId)
    );
    const directCousinIds = cousinRels.map(r =>
      r.person1_id === memberId ? r.person2_id : r.person1_id
    );
    directCousinIds.forEach(id => {
      const cousin = members.find(m => m.id === id);
      if (cousin && !cousins.find(c => c.id === cousin.id)) {
        cousins.push(cousin);
      }
    });

    const memberParents = getParents(memberId);
    memberParents.forEach(parent => {
      const unclesAunts = getSiblings(parent.id);
      unclesAunts.forEach(ua => {
        const uaChildren = getChildren(ua.id);
        uaChildren.forEach(cousin => {
          if (!cousins.find(c => c.id === cousin.id)) {
            cousins.push(cousin);
          }
        });
      });
    });

    return cousins;
  };

  const getGrandparents = (memberId: string): FamilyMember[] => {
    const grandparents: FamilyMember[] = [];
    const memberParents = getParents(memberId);

    memberParents.forEach(parent => {
      const parentParents = getParents(parent.id);
      parentParents.forEach(grandparent => {
        if (!grandparents.find(gp => gp.id === grandparent.id)) {
          grandparents.push(grandparent);
        }
      });
    });

    return grandparents;
  };

  const getGrandchildren = (memberId: string): FamilyMember[] => {
    const grandchildren: FamilyMember[] = [];
    const memberChildren = getChildren(memberId);

    memberChildren.forEach(child => {
      const childChildren = getChildren(child.id);
      childChildren.forEach(grandchild => {
        if (!grandchildren.find(gc => gc.id === grandchild.id)) {
          grandchildren.push(grandchild);
        }
      });
    });

    return grandchildren;
  };

  const getUnclesAunts = (memberId: string): FamilyMember[] => {
    const unclesAunts: FamilyMember[] = [];
    const memberParents = getParents(memberId);

    memberParents.forEach(parent => {
      const parentSiblings = getSiblings(parent.id);
      parentSiblings.forEach(sibling => {
        if (!unclesAunts.find(ua => ua.id === sibling.id)) {
          unclesAunts.push(sibling);
        }
      });
    });

    return unclesAunts;
  };

  const getNephewsNieces = (memberId: string): FamilyMember[] => {
    const nephewsNieces: FamilyMember[] = [];
    const memberSiblings = getSiblings(memberId);

    memberSiblings.forEach(sibling => {
      const siblingChildren = getChildren(sibling.id);
      siblingChildren.forEach(child => {
        if (!nephewsNieces.find(nn => nn.id === child.id)) {
          nephewsNieces.push(child);
        }
      });
    });

    return nephewsNieces;
  };

  const buildExtendedFamily = (focusMemberId: string) => {
    const focusPerson = members.find(m => m.id === focusMemberId);
    if (!focusPerson) return null;

    const parents = getParents(focusMemberId);
    const siblings = getSiblings(focusMemberId);
    const children = getChildren(focusMemberId);

    const grandparents: { maternal: FamilyMember[], paternal: FamilyMember[] } = { maternal: [], paternal: [] };
    const unclesAunts: { maternal: FamilyMember[], paternal: FamilyMember[] } = { maternal: [], paternal: [] };
    const cousins: { maternal: FamilyMember[], paternal: FamilyMember[] } = { maternal: [], paternal: [] };

    const mother = parents.find(p => p.gender === 'female');
    const father = parents.find(p => p.gender === 'male');

    if (mother) {
      grandparents.maternal = getParents(mother.id);
      const maternalUnclesAunts = getSiblings(mother.id);
      unclesAunts.maternal = maternalUnclesAunts;
      maternalUnclesAunts.forEach(ua => {
        const uaChildren = getChildren(ua.id);
        cousins.maternal.push(...uaChildren);
      });
    }

    if (father) {
      grandparents.paternal = getParents(father.id);
      const paternalUnclesAunts = getSiblings(father.id);
      unclesAunts.paternal = paternalUnclesAunts;
      paternalUnclesAunts.forEach(ua => {
        const uaChildren = getChildren(ua.id);
        cousins.paternal.push(...uaChildren);
      });
    }

    const nephewsNieces: FamilyMember[] = [];
    siblings.forEach(sibling => {
      const siblingChildren = getChildren(sibling.id);
      nephewsNieces.push(...siblingChildren);
    });

    const grandchildren: FamilyMember[] = [];
    children.forEach(child => {
      const childChildren = getChildren(child.id);
      grandchildren.push(...childChildren);
    });

    return {
      focus: focusPerson,
      parents: { mother, father },
      siblings,
      children,
      grandparents,
      unclesAunts,
      cousins,
      nephewsNieces,
      grandchildren
    };
  };

  const handleMemberPhotoClick = (member: FamilyMember) => {
    if (editMode && onEditMemberSelect) {
      onEditMemberSelect(member);
    } else if (onMemberClick) {
      onMemberClick(member);
    }
  };

  const renderMemberCard = (member: FamilyMember, isFocused: boolean = false, isParent: boolean = false) => {
    const isAlive = !member.death_date;
    const memberParents = getParents(member.id);
    const memberChildren = getChildren(member.id);
    const memberSpouses = getSpousesAndCoParents(member.id);
    const memberSiblings = getSiblings(member.id);
    const memberCousins = getCousins(member.id);
    const memberGrandparents = getGrandparents(member.id);
    const memberGrandchildren = getGrandchildren(member.id);

    const officialSpouseRels = relationships.filter(
      r => r.relationship_type === 'spouse' &&
           (r.person1_id === member.id || r.person2_id === member.id)
    );
    const officialSpouseIds = officialSpouseRels.map(r =>
      r.person1_id === member.id ? r.person2_id : r.person1_id
    );

    return (
      <div
        className={`
          relative px-2 py-2 rounded-md border min-w-[180px] max-w-[180px]
          transition-all duration-200 hover:shadow-md
          ${editMode ? 'bg-amber-50 border-amber-400' :
            isFocused ? 'bg-amber-100 border-amber-500 shadow-lg ring-2 ring-amber-300' :
            isParent ? 'bg-green-50 border-green-400' :
            isAlive ? 'bg-blue-50 border-blue-400' : 'bg-gray-50 border-gray-400'}
          ${selectedMember?.id === member.id && !isFocused && !editMode ? 'ring-2 ring-blue-300' : ''}
        `}
      >
        <div className="flex flex-col items-center gap-1">
          {member.photo_url && (
            <button
              onClick={() => {
                handleMemberPhotoClick(member);
              }}
              className="hover:scale-105 transition-transform"
            >
              <img
                src={member.photo_url}
                alt={`${member.first_name} ${member.last_name}`}
                className="w-12 h-12 object-cover rounded-full border border-white shadow-sm cursor-pointer"
              />
            </button>
          )}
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
            className="w-full text-center"
          >
            <div className="flex flex-col items-center">
              <div className="flex flex-col items-center gap-0.5">
                {!member.photo_url && (
                  <User size={14} className={isFocused ? 'text-amber-700' : isAlive ? 'text-blue-600' : 'text-gray-600'} />
                )}
                <span className="font-semibold text-xs leading-tight">
                  {member.first_name}
                </span>
                <span className="font-semibold text-xs leading-tight">
                  {member.last_name}
                </span>
                {isFocused ? (
                  <span className="mt-0.5 px-1.5 py-0.5 bg-amber-500 text-white text-[10px] rounded-full font-bold">Détails</span>
                ) : (
                  <span className="mt-0.5 px-1.5 py-0.5 bg-blue-500 text-white text-[10px] rounded-full font-bold hover:bg-blue-600 transition-colors">Appuyer pour voir les détails</span>
                )}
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
          </button>
        </div>

        {(memberSpouses.length > 0 || memberParents.length > 0 || memberSiblings.length > 0 || memberChildren.length > 0 || memberCousins.length > 0 || memberGrandparents.length > 0 || memberGrandchildren.length > 0) && (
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
                        handleMemberPhotoClick(parent);
                      }}
                      className="hover:scale-110 transition-transform"
                      title={`${parent.first_name} ${parent.last_name}`}
                    >
                      {parent.photo_url ? (
                        <img
                          src={parent.photo_url}
                          alt={`${parent.first_name} ${parent.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border border-white shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border border-white shadow-sm flex items-center justify-center">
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
                          handleMemberPhotoClick(spouse);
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
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Frères/Sœurs</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberSiblings.map(sibling => (
                    <button
                      key={sibling.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(sibling);
                      }}
                      className="hover:scale-110 transition-transform"
                      title={`${sibling.first_name} ${sibling.last_name}`}
                    >
                      {sibling.photo_url ? (
                        <img
                          src={sibling.photo_url}
                          alt={`${sibling.first_name} ${sibling.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border border-white shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border border-white shadow-sm flex items-center justify-center">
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
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Cousins/Cousines</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberCousins.map(cousin => (
                    <button
                      key={cousin.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(cousin);
                      }}
                      className="hover:scale-110 transition-transform"
                      title={`${cousin.first_name} ${cousin.last_name}`}
                    >
                      {cousin.photo_url ? (
                        <img
                          src={cousin.photo_url}
                          alt={`${cousin.first_name} ${cousin.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border border-white shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border border-white shadow-sm flex items-center justify-center">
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
                          handleMemberPhotoClick(spouse);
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

            {memberGrandparents.length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Grands-parents</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberGrandparents.map(gp => (
                    <button
                      key={gp.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(gp);
                      }}
                      className="hover:scale-110 transition-transform"
                      title={`${gp.first_name} ${gp.last_name}`}
                    >
                      {gp.photo_url ? (
                        <img
                          src={gp.photo_url}
                          alt={`${gp.first_name} ${gp.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border border-amber-300 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border border-amber-300 shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberChildren.length > 0 && (
              <div className="mb-1.5">
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Enfants</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberChildren.map(child => (
                    <button
                      key={child.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(child);
                      }}
                      className="hover:scale-110 transition-transform"
                      title={`${child.first_name} ${child.last_name}`}
                    >
                      {child.photo_url ? (
                        <img
                          src={child.photo_url}
                          alt={`${child.first_name} ${child.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border border-white shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border border-white shadow-sm flex items-center justify-center">
                          <User size={12} className="text-gray-600" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {memberGrandchildren.length > 0 && (
              <div>
                <p className="text-[9px] font-bold text-gray-500 mb-1 uppercase">Petits-enfants</p>
                <div className="flex gap-1 flex-wrap justify-center">
                  {memberGrandchildren.map(gc => (
                    <button
                      key={gc.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMemberPhotoClick(gc);
                      }}
                      className="hover:scale-110 transition-transform"
                      title={`${gc.first_name} ${gc.last_name}`}
                    >
                      {gc.photo_url ? (
                        <img
                          src={gc.photo_url}
                          alt={`${gc.first_name} ${gc.last_name}`}
                          className="w-6 h-6 object-cover rounded-full border border-sky-300 shadow-sm"
                        />
                      ) : (
                        <div className="w-6 h-6 bg-gray-300 rounded-full border border-sky-300 shadow-sm flex items-center justify-center">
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

  const renderAncestorTree = (node: TreeNode | undefined, direction: 'left' | 'right', level: number = 0) => {
    if (!node) return null;

    const { member, children } = node;
    const offset = 150 + (level * 100);

    return (
      <div
        className="absolute flex flex-col items-center"
        style={{
          [direction === 'left' ? 'right' : 'left']: `${offset}px`,
          top: `${-200 - (level * 150)}px`
        }}
      >
        <div className="flex items-center gap-4">
          {renderMemberCard(member, false, true)}
        </div>

        {children.length > 0 && (
          <>
            {children.map((child, index) => (
              <div key={child.member.id}>
                {renderAncestorTree(child, direction, level + 1)}
              </div>
            ))}
          </>
        )}
      </div>
    );
  };

  const renderDescendantTree = (node: TreeNode, isRoot: boolean = false, level: number = 0) => {
    const { member, children, spouse } = node;
    const hasChildren = children.length > 0;

    const bgColor = level === 0 ? 'bg-blue-50' : level === 1 ? 'bg-green-50' : level === 2 ? 'bg-yellow-50' : 'bg-gray-50';
    const borderColor = level === 0 ? 'border-blue-300' : level === 1 ? 'border-green-300' : level === 2 ? 'border-yellow-300' : 'border-gray-300';

    return (
      <div className="flex flex-col items-center">
        <div className={`flex items-center gap-4 mb-4 ${bgColor} p-3 rounded-lg border-2 ${borderColor}`}>
          <div className={`${isRoot ? 'ring-4 ring-amber-400 ring-offset-4 rounded-lg' : ''}`}>
            {renderMemberCard(member, isRoot)}
          </div>
          {spouse && (
            <>
              <div className="flex items-center justify-center w-8 h-8 bg-pink-100 rounded-full">
                <div className="text-lg text-pink-600 font-bold">♥</div>
              </div>
              {renderMemberCard(spouse)}
            </>
          )}
        </div>

        {hasChildren && (
          <div className="flex flex-col items-center">
            <div className={`w-1 bg-gradient-to-b from-gray-500 to-gray-400 rounded-full ${level === 0 ? 'h-20' : 'h-16'}`}></div>

            <div className="relative">
              {children.length > 1 && (
                <div
                  className="absolute top-0 h-1 bg-gray-400 rounded-full"
                  style={{
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: `${(children.length - 1) * (level === 0 ? 220 : 180) + 120}px`
                  }}
                ></div>
              )}

              <div className={`flex ${children.length > 2 ? 'gap-8' : 'gap-16'} pt-6`}>
                {children.map((child, index) => (
                  <div key={child.member.id} className="flex flex-col items-center relative">
                    <div className={`w-1 bg-gray-400 rounded-full absolute ${level === 0 ? 'top-[-80px] h-20' : 'top-[-64px] h-16'}`}></div>
                    <div className="transform hover:scale-105 transition-transform">
                      {renderDescendantTree(child, false, level + 1)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderExtendedFamily = (extendedFamily: ReturnType<typeof buildExtendedFamily>) => {
    if (!extendedFamily) return null;

    const {
      focus,
      parents,
      siblings,
      children,
      grandparents,
      unclesAunts,
      cousins,
      nephewsNieces,
      grandchildren
    } = extendedFamily;

    return (
      <div className="w-full overflow-auto p-4">
        <div className="flex flex-col items-center gap-6 min-w-max">

          <div className="flex items-start gap-16">
            {grandparents.maternal.length > 0 && (
              <div className="flex flex-col items-center">
                <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Grands-parents maternels</p>
                <div className="flex gap-2">
                  {grandparents.maternal.map(gp => (
                    <div key={gp.id}>{renderMemberCard(gp, false, true)}</div>
                  ))}
                </div>
              </div>
            )}

            {grandparents.paternal.length > 0 && (
              <div className="flex flex-col items-center">
                <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Grands-parents paternels</p>
                <div className="flex gap-2">
                  {grandparents.paternal.map(gp => (
                    <div key={gp.id}>{renderMemberCard(gp, false, true)}</div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {(grandparents.maternal.length > 0 || grandparents.paternal.length > 0) && (
            <div className="h-6 w-0.5 bg-gray-300"></div>
          )}

          {(parents.mother || parents.father || unclesAunts.maternal.length > 0 || unclesAunts.paternal.length > 0) && (
            <div className="flex items-start gap-12">
              {unclesAunts.maternal.length > 0 && (
                <div className="flex flex-col items-center">
                  <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Oncles/Tantes maternels</p>
                  <div className="flex gap-2 flex-wrap max-w-[400px] justify-center">
                    {unclesAunts.maternal.map(ua => (
                      <div key={ua.id}>{renderMemberCard(ua)}</div>
                    ))}
                  </div>
                </div>
              )}

              {(parents.mother || parents.father) && (
                <div className="flex flex-col items-center gap-2">
                  <p className="text-[10px] font-bold text-gray-500 mb-1 text-center uppercase">Parents</p>
                  <div className="flex gap-2">
                    {parents.mother && renderMemberCard(parents.mother, false, true)}
                    {parents.father && renderMemberCard(parents.father, false, true)}
                  </div>
                </div>
              )}

              {unclesAunts.paternal.length > 0 && (
                <div className="flex flex-col items-center">
                  <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Oncles/Tantes paternels</p>
                  <div className="flex gap-2 flex-wrap max-w-[400px] justify-center">
                    {unclesAunts.paternal.map(ua => (
                      <div key={ua.id}>{renderMemberCard(ua)}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {(parents.mother || parents.father || unclesAunts.maternal.length > 0 || unclesAunts.paternal.length > 0) && (
            <div className="h-6 w-0.5 bg-gray-300"></div>
          )}

          <div className="flex items-start gap-12">
            {unclesAunts.maternal.length > 0 && (
              <div className="flex flex-col items-center">
                <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Cousins maternels (enfants des oncles/tantes)</p>
                <div className="flex gap-6 flex-wrap max-w-[500px] justify-center">
                  {unclesAunts.maternal.map(ua => {
                    const uaChildren = getChildren(ua.id);
                    if (uaChildren.length === 0) return null;
                    return (
                      <div key={ua.id} className="flex flex-col items-center bg-gray-50 p-3 rounded-lg">
                        <div className="mb-2 opacity-60 scale-75">
                          {renderMemberCard(ua)}
                        </div>
                        <div className="h-3 w-0.5 bg-gray-300"></div>
                        <div className="flex gap-2 flex-wrap justify-center mt-2">
                          {uaChildren.map(child => (
                            <div key={child.id}>{renderMemberCard(child)}</div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-col items-center">
              <div className="flex gap-3 flex-wrap justify-center max-w-[600px]">
                {siblings.map(sibling => (
                  <div key={sibling.id}>{renderMemberCard(sibling)}</div>
                ))}
                <div>{renderMemberCard(focus, true)}</div>
              </div>
            </div>

            {unclesAunts.paternal.length > 0 && (
              <div className="flex flex-col items-center">
                <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Cousins paternels (enfants des oncles/tantes)</p>
                <div className="flex gap-6 flex-wrap max-w-[500px] justify-center">
                  {unclesAunts.paternal.map(ua => {
                    const uaChildren = getChildren(ua.id);
                    if (uaChildren.length === 0) return null;
                    return (
                      <div key={ua.id} className="flex flex-col items-center bg-gray-50 p-3 rounded-lg">
                        <div className="mb-2 opacity-60 scale-75">
                          {renderMemberCard(ua)}
                        </div>
                        <div className="h-3 w-0.5 bg-gray-300"></div>
                        <div className="flex gap-2 flex-wrap justify-center mt-2">
                          {uaChildren.map(child => (
                            <div key={child.id}>{renderMemberCard(child)}</div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {(children.length > 0 || siblings.some(s => getChildren(s.id).length > 0)) && (
            <>
              <div className="h-6 w-0.5 bg-gray-300"></div>
              <div className="flex items-start gap-8 justify-center flex-wrap">
                {siblings.map(sibling => {
                  const siblingChildren = getChildren(sibling.id);
                  if (siblingChildren.length === 0) return null;
                  return (
                    <div key={sibling.id} className="flex flex-col items-center bg-gray-50 p-3 rounded-lg">
                      <p className="text-[9px] font-bold text-gray-500 mb-2 uppercase">Neveux/Nièces</p>
                      <div className="mb-2 opacity-60 scale-75">
                        {renderMemberCard(sibling)}
                      </div>
                      <div className="h-3 w-0.5 bg-gray-300"></div>
                      <div className="flex gap-2 flex-wrap justify-center mt-2 max-w-[300px]">
                        {siblingChildren.map(child => (
                          <div key={child.id}>{renderMemberCard(child)}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {children.length > 0 && (
                  <div className="flex flex-col items-center bg-amber-50 p-3 rounded-lg border-2 border-amber-200">
                    <p className="text-[9px] font-bold text-amber-700 mb-2 uppercase">Mes Enfants</p>
                    <div className="mb-2 opacity-60 scale-75">
                      {renderMemberCard(focus)}
                    </div>
                    <div className="h-3 w-0.5 bg-gray-300"></div>
                    <div className="flex gap-2 flex-wrap justify-center mt-2 max-w-[400px]">
                      {children.map(child => (
                        <div key={child.id}>{renderMemberCard(child)}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {grandchildren.length > 0 && (
            <>
              <div className="h-6 w-0.5 bg-gray-300"></div>
              <div className="flex flex-col items-center">
                <p className="text-[10px] font-bold text-gray-500 mb-2 uppercase">Petits-enfants</p>
                <div className="flex gap-2 flex-wrap max-w-[800px] justify-center">
                  {grandchildren.map(gc => (
                    <div key={gc.id}>{renderMemberCard(gc)}</div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderFocusedStructure = (structure: FocusedTreeStructure) => {
    const { focusedMember, siblings, father, mother, fatherTree, motherTree, descendantsTree } = structure;

    return (
      <div className="w-full h-full overflow-auto">
        <div className="relative min-h-[2000px] flex items-center justify-center pt-[800px]">
          {motherTree && (
            <div className="absolute" style={{ left: '50%', top: '800px' }}>
              {renderAncestorTree(motherTree, 'left')}
            </div>
          )}

          {fatherTree && (
            <div className="absolute" style={{ left: '50%', top: '800px' }}>
              {renderAncestorTree(fatherTree, 'right')}
            </div>
          )}

          <div className="relative z-10 flex flex-col items-center">
            {(father || mother) && (
              <>
                <div className="flex items-center gap-16 mb-8">
                  {mother && (
                    <div className="flex flex-col items-center">
                      <p className="text-xs font-bold text-gray-500 mb-2 uppercase">Mère</p>
                      {renderMemberCard(mother, false, true)}
                    </div>
                  )}
                  {father && (
                    <div className="flex flex-col items-center">
                      <p className="text-xs font-bold text-gray-500 mb-2 uppercase">Père</p>
                      {renderMemberCard(father, false, true)}
                    </div>
                  )}
                </div>
                <div className="h-12 w-0.5 bg-gray-300"></div>
              </>
            )}

            <div className="flex flex-wrap items-start justify-center gap-8 mb-8">
              {siblings.map(sibling => (
                <div key={sibling.id}>
                  {renderMemberCard(sibling)}
                </div>
              ))}
              <div className="bg-amber-50 p-6 rounded-xl border-4 border-amber-400 shadow-xl">
                <p className="text-xs font-bold text-amber-700 mb-3 text-center uppercase">Personne Sélectionnée</p>
                {renderMemberCard(focusedMember, true)}
              </div>
            </div>

            {descendantsTree.length > 0 && descendantsTree[0].children.length > 0 && (
              <>
                <div className="w-1 bg-gradient-to-b from-amber-400 via-gray-500 to-gray-400 rounded-full h-20"></div>
                <div className="relative">
                  {descendantsTree[0].children.length > 1 && (
                    <div
                      className="absolute top-0 h-1 bg-gray-400 rounded-full"
                      style={{
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: `${(descendantsTree[0].children.length - 1) * 220 + 140}px`
                      }}
                    ></div>
                  )}
                  <div className="flex gap-16 pt-6 flex-wrap justify-center">
                    {descendantsTree[0].children.map((childTree, index) => (
                      <div key={childTree.member.id} className="flex flex-col items-center relative">
                        <div className="w-1 bg-gray-400 rounded-full absolute top-[-80px] h-20"></div>
                        <div className="transform hover:scale-105 transition-transform">
                          {renderDescendantTree(childTree, false, 0)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderOldTree = (node: TreeNode) => {
    const { member, children, spouse } = node;

    return (
      <div className="flex flex-col items-center mb-8">
        <div className="flex items-center gap-4">
          {renderMemberCard(member)}
          {spouse && (
            <>
              <div className="text-2xl text-gray-400 font-bold">+</div>
              {renderMemberCard(spouse)}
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
                  {renderOldTree(child)}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderAncestorTreeInverted = (node: TreeNode) => {
    const { member, children } = node;

    const father = children.find(c => c.member.gender === 'male');
    const mother = children.find(c => c.member.gender === 'female');
    const otherParents = children.filter(c => c.member.gender !== 'male' && c.member.gender !== 'female');

    const hasParents = father || mother || otherParents.length > 0;

    return (
      <div className="flex flex-col items-center mt-8">
        {hasParents && (
          <>
            <div className="flex gap-8 relative justify-center">
              {(father || mother || otherParents.length > 0) && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gray-300"></div>
              )}

              {father && (
                <div className="flex flex-col items-center">
                  {renderAncestorTreeInverted(father)}
                  <div className="h-8 w-0.5 bg-gray-300"></div>
                </div>
              )}

              {mother && (
                <div className="flex flex-col items-center">
                  {renderAncestorTreeInverted(mother)}
                  <div className="h-8 w-0.5 bg-gray-300"></div>
                </div>
              )}

              {otherParents.map((parent) => (
                <div key={parent.member.id} className="flex flex-col items-center">
                  {renderAncestorTreeInverted(parent)}
                  <div className="h-8 w-0.5 bg-gray-300"></div>
                </div>
              ))}
            </div>
            <div className="h-8 w-0.5 bg-gray-300"></div>
          </>
        )}

        <div className="flex items-center gap-4">
          {renderMemberCard(member)}
        </div>
      </div>
    );
  };

  const renderGeneralTree = (extendedFamily: ReturnType<typeof buildExtendedFamily>) => {
    if (!extendedFamily) return null;

    const {
      focus,
      parents,
      siblings,
      children,
      grandparents,
      cousins,
      grandchildren
    } = extendedFamily;

    const allGrandparents = [...grandparents.maternal, ...grandparents.paternal];
    const allCousins = [...cousins.maternal, ...cousins.paternal];

    return (
      <div className="flex flex-col items-center p-8 space-y-6 bg-gradient-to-br from-slate-50 to-blue-50 min-h-screen">
        {allGrandparents.length > 0 && (
          <>
            <div className="flex flex-col items-center">
              <div className="bg-amber-100 px-4 py-2 rounded-full mb-4">
                <p className="text-sm font-bold text-amber-800 uppercase">Grands-parents</p>
              </div>
              <div className="flex gap-6 items-center bg-white p-6 rounded-2xl shadow-lg border-2 border-amber-300">
                {allGrandparents.map(gp => (
                  <div key={gp.id}>{renderMemberCard(gp, false, true)}</div>
                ))}
              </div>
            </div>
            <div className="w-1 h-16 bg-gradient-to-b from-amber-400 to-green-400 rounded-full"></div>
          </>
        )}

        {(parents.mother || parents.father) && (
          <>
            <div className="flex flex-col items-center">
              <div className="bg-green-100 px-4 py-2 rounded-full mb-4">
                <p className="text-sm font-bold text-green-800 uppercase">Parents</p>
              </div>
              <div className="flex gap-4 items-center bg-white p-6 rounded-2xl shadow-lg border-2 border-green-300">
                {parents.mother && renderMemberCard(parents.mother, false, true)}
                {parents.father && renderMemberCard(parents.father, false, true)}
              </div>
            </div>
            <div className="w-1 h-16 bg-gradient-to-b from-green-400 to-yellow-400 rounded-full"></div>
          </>
        )}

        <div className="flex flex-col items-center relative">
          <div className="bg-yellow-100 px-4 py-2 rounded-full mb-4">
            <p className="text-sm font-bold text-yellow-800 uppercase">
              Ma Génération
            </p>
          </div>

          <div className="bg-white p-8 rounded-2xl shadow-2xl border-4 border-yellow-300">
            {siblings.length > 0 && (
              <div className="mb-6">
                <p className="text-xs font-bold text-gray-600 mb-3 uppercase text-center">Frères & Sœurs</p>
                <div className="flex gap-4 items-center mb-6">
                  {siblings.map(sibling => (
                    <div key={sibling.id}>{renderMemberCard(sibling)}</div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-center mb-4">
              <div className="bg-amber-50 p-6 rounded-xl border-4 border-amber-400 shadow-xl">
                <p className="text-xs font-bold text-amber-700 mb-3 text-center uppercase">Personne Sélectionnée</p>
                {renderMemberCard(focus, true)}
              </div>
            </div>

            {allCousins.length > 0 && (
              <div className="mt-6">
                <p className="text-xs font-bold text-gray-600 mb-3 uppercase text-center">Cousins & Cousines</p>
                <div className="flex gap-4 flex-wrap justify-center max-w-4xl">
                  {allCousins.slice(0, 8).map(cousin => (
                    <div key={cousin.id}>{renderMemberCard(cousin)}</div>
                  ))}
                  {allCousins.length > 8 && (
                    <div className="flex items-center justify-center min-w-[180px] px-4 py-8 bg-gray-100 rounded-lg border-2 border-gray-300">
                      <p className="text-sm font-bold text-gray-600">+{allCousins.length - 8} autres</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {children.length > 0 && (
          <>
            <div className="w-1 h-16 bg-gradient-to-b from-yellow-400 to-blue-400 rounded-full"></div>
            <div className="flex flex-col items-center">
              <div className="bg-blue-100 px-4 py-2 rounded-full mb-4">
                <p className="text-sm font-bold text-blue-800 uppercase">Enfants</p>
              </div>
              <div className="flex gap-4 flex-wrap justify-center bg-white p-6 rounded-2xl shadow-lg border-2 border-blue-300 max-w-4xl">
                {children.map(child => (
                  <div key={child.id}>{renderMemberCard(child)}</div>
                ))}
              </div>
            </div>
          </>
        )}

        {grandchildren.length > 0 && (
          <>
            <div className="w-1 h-16 bg-gradient-to-b from-blue-400 to-sky-400 rounded-full"></div>
            <div className="flex flex-col items-center">
              <div className="bg-sky-100 px-4 py-2 rounded-full mb-4">
                <p className="text-sm font-bold text-sky-800 uppercase">Petits-enfants</p>
              </div>
              <div className="flex gap-8 flex-wrap justify-center max-w-6xl">
                {children.map(child => {
                  const childChildren = getChildren(child.id);
                  if (childChildren.length === 0) return null;
                  return (
                    <div key={child.id} className="flex flex-col items-center bg-white p-4 rounded-2xl shadow-lg border-2 border-sky-300">
                      <p className="text-[10px] font-bold text-sky-700 mb-3 uppercase">
                        Enfants de {child.first_name}
                      </p>
                      <div className="mb-3 opacity-70 scale-75">
                        {renderMemberCard(child)}
                      </div>
                      <div className="h-6 w-0.5 bg-sky-300"></div>
                      <div className="flex gap-3 flex-wrap justify-center mt-3">
                        {childChildren.map(gc => (
                          <div key={gc.id}>{renderMemberCard(gc)}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  const renderFinalCompleteView = (extendedFamily: ReturnType<typeof buildExtendedFamily>) => {
    if (!extendedFamily) return null;

    const {
      focus,
      parents,
      siblings,
      children,
      grandparents,
      unclesAunts,
      cousins,
      nephewsNieces,
      grandchildren
    } = extendedFamily;

    const allGrandparents = [...grandparents.maternal, ...grandparents.paternal];
    const allUnclesAunts = [...unclesAunts.maternal, ...unclesAunts.paternal];
    const allCousins = [...cousins.maternal, ...cousins.paternal];

    return (
      <div className="flex flex-col items-center p-8 space-y-8 bg-gradient-to-br from-slate-50 to-blue-50 min-h-screen">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-7xl">
          <h1 className="text-3xl font-bold text-center mb-8 text-gray-800">
            Arbre Familial Complet de {focus.first_name} {focus.last_name}
          </h1>

          {allGrandparents.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Grands-parents ({allGrandparents.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-amber-50 p-4 rounded-lg border-2 border-amber-200">
                {allGrandparents.map(gp => (
                  <div key={gp.id}>{renderMemberCard(gp, false, true)}</div>
                ))}
              </div>
            </div>
          )}

          {(parents.mother || parents.father) && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Parents
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-green-50 p-4 rounded-lg border-2 border-green-200">
                {parents.mother && renderMemberCard(parents.mother, false, true)}
                {parents.father && renderMemberCard(parents.father, false, true)}
              </div>
            </div>
          )}

          {allUnclesAunts.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Oncles & Tantes ({allUnclesAunts.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-teal-50 p-4 rounded-lg border-2 border-teal-200">
                {allUnclesAunts.map(ua => (
                  <div key={ua.id}>{renderMemberCard(ua)}</div>
                ))}
              </div>
            </div>
          )}

          {siblings.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Frères & Sœurs ({siblings.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-yellow-50 p-4 rounded-lg border-2 border-yellow-200">
                {siblings.map(sibling => (
                  <div key={sibling.id}>{renderMemberCard(sibling)}</div>
                ))}
              </div>
            </div>
          )}

          <div className="mb-8">
            <h2 className="text-xl font-bold text-amber-600 mb-4 flex items-center gap-2">
              <Users size={20} />
              Personne Sélectionnée
            </h2>
            <div className="flex justify-center bg-amber-50 p-6 rounded-lg border-4 border-amber-400">
              {renderMemberCard(focus, true)}
            </div>
          </div>

          {allCousins.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Cousins & Cousines ({allCousins.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-orange-50 p-4 rounded-lg border-2 border-orange-200">
                {allCousins.map(cousin => (
                  <div key={cousin.id}>{renderMemberCard(cousin)}</div>
                ))}
              </div>
            </div>
          )}

          {children.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Enfants ({children.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-blue-50 p-4 rounded-lg border-2 border-blue-200">
                {children.map(child => (
                  <div key={child.id}>{renderMemberCard(child)}</div>
                ))}
              </div>
            </div>
          )}

          {nephewsNieces.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Neveux & Nièces ({nephewsNieces.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-cyan-50 p-4 rounded-lg border-2 border-cyan-200">
                {nephewsNieces.map(nn => (
                  <div key={nn.id}>{renderMemberCard(nn)}</div>
                ))}
              </div>
            </div>
          )}

          {grandchildren.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-bold text-gray-700 mb-4 flex items-center gap-2">
                <Users size={20} />
                Petits-enfants ({grandchildren.length})
              </h2>
              <div className="flex gap-4 flex-wrap justify-center bg-sky-50 p-4 rounded-lg border-2 border-sky-200">
                {grandchildren.map(gc => (
                  <div key={gc.id}>{renderMemberCard(gc)}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderCompleteView = (extendedFamily: ReturnType<typeof buildExtendedFamily>) => {
    if (!extendedFamily) return null;

    const {
      focus,
      parents,
      siblings,
      children,
      grandparents,
      grandchildren
    } = extendedFamily;

    return (
      <div className="flex flex-col items-center p-8 space-y-8">
        {(grandparents.maternal.length > 0 || grandparents.paternal.length > 0) && (
          <>
            <div className="flex flex-col items-center">
              <p className="text-sm font-bold text-gray-600 mb-4 uppercase">Grands-parents</p>
              <div className="flex items-center gap-12">
                {grandparents.maternal.length > 0 && (
                  <div className="flex gap-2">
                    {grandparents.maternal.map(gp => (
                      <div key={gp.id}>{renderMemberCard(gp, false, true)}</div>
                    ))}
                  </div>
                )}
                {grandparents.paternal.length > 0 && (
                  <div className="flex gap-2">
                    {grandparents.paternal.map(gp => (
                      <div key={gp.id}>{renderMemberCard(gp, false, true)}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="h-8 w-0.5 bg-gray-300"></div>
          </>
        )}

        {(parents.mother || parents.father) && (
          <>
            <div className="flex flex-col items-center">
              <p className="text-sm font-bold text-gray-600 mb-4 uppercase">Parents</p>
              <div className="flex gap-2">
                {parents.mother && renderMemberCard(parents.mother, false, true)}
                {parents.father && renderMemberCard(parents.father, false, true)}
              </div>
            </div>
            <div className="h-8 w-0.5 bg-gray-300"></div>
          </>
        )}

        <div className="flex flex-col items-center">
          <p className="text-sm font-bold text-amber-600 mb-4 uppercase">Personne sélectionnée {siblings.length > 0 && '& Frères/Sœurs'}</p>
          <div className="flex gap-4 items-center">
            {siblings.map(sibling => (
              <div key={sibling.id}>{renderMemberCard(sibling)}</div>
            ))}
            {renderMemberCard(focus, true)}
          </div>
        </div>

        {(children.length > 0 || siblings.some(s => getChildren(s.id).length > 0)) && (
          <>
            <div className="h-8 w-0.5 bg-gray-300"></div>
            <div className="flex flex-col items-center w-full">
              <p className="text-sm font-bold text-gray-600 mb-4 uppercase">
                Enfants {siblings.some(s => getChildren(s.id).length > 0) && '& Neveux/Nièces (Cousins)'}
              </p>
              <div className="flex gap-8 flex-wrap justify-center max-w-6xl">
                {siblings.map(sibling => {
                  const siblingChildren = getChildren(sibling.id);
                  if (siblingChildren.length === 0) return null;
                  return (
                    <div key={sibling.id} className="flex flex-col items-center">
                      <div className="mb-2 opacity-60 scale-75">
                        {renderMemberCard(sibling)}
                      </div>
                      <div className="h-4 w-0.5 bg-gray-300"></div>
                      <div className="flex gap-2 flex-wrap justify-center mt-2">
                        {siblingChildren.map(child => (
                          <div key={child.id}>{renderMemberCard(child)}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {children.length > 0 && (
                  <div className="flex flex-col items-center">
                    <div className="mb-2 opacity-60 scale-75">
                      {renderMemberCard(focus)}
                    </div>
                    <div className="h-4 w-0.5 bg-gray-300"></div>
                    <div className="flex gap-2 flex-wrap justify-center mt-2">
                      {children.map(child => (
                        <div key={child.id}>{renderMemberCard(child)}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {grandchildren.length > 0 && (
          <>
            <div className="h-8 w-0.5 bg-gray-300"></div>
            <div className="flex flex-col items-center w-full">
              <p className="text-sm font-bold text-gray-600 mb-4 uppercase">Petits-enfants</p>
              <div className="flex gap-8 flex-wrap justify-center max-w-6xl">
                {children.map(child => {
                  const childChildren = getChildren(child.id);
                  if (childChildren.length === 0) return null;
                  return (
                    <div key={child.id} className="flex flex-col items-center bg-sky-50 p-3 rounded-lg border-2 border-sky-200">
                      <p className="text-[9px] font-bold text-sky-700 mb-2 uppercase">Enfants de {child.first_name}</p>
                      <div className="mb-2 opacity-60 scale-75">
                        {renderMemberCard(child)}
                      </div>
                      <div className="h-4 w-0.5 bg-gray-300"></div>
                      <div className="flex gap-2 flex-wrap justify-center mt-2">
                        {childChildren.map(gc => (
                          <div key={gc.id}>{renderMemberCard(gc)}</div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full">
      <div className="flex-1 overflow-auto bg-gradient-to-br from-slate-50 to-blue-50">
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
        ) : focusedMemberId ? (
          renderGeneralTree(buildExtendedFamily(focusedMemberId))
        ) : fallbackTree.length > 0 ? (
          <div className="flex justify-center gap-16 p-8">
            {fallbackTree.map((root) => renderOldTree(root))}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-500">
              <User size={48} className="mx-auto mb-4 opacity-50" />
              <p className="text-lg">Aucun membre de la famille pour le moment</p>
              <p className="text-sm mt-2">Ajoutez des membres pour commencer</p>
            </div>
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
                <button
                  onClick={() => handleMemberPhotoClick(selectedMember)}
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

            <div className="pt-4 border-t border-gray-200">
              <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1 mb-3">
                <Users size={14} />
                Liens de parenté
              </label>

              {(() => {
                const memberSpouses = getSpouses(selectedMember.id);
                const memberCoParents = getCoParents(selectedMember.id).filter(
                  cp => !memberSpouses.find(s => s.id === cp.id)
                );
                const memberParents = getParents(selectedMember.id);
                const memberChildren = getChildren(selectedMember.id);
                const memberGrandparents = getGrandparents(selectedMember.id);
                const memberGrandchildren = getGrandchildren(selectedMember.id);
                const memberSiblings = getSiblings(selectedMember.id);
                const memberUnclesAunts = getUnclesAunts(selectedMember.id);
                const memberNephewsNieces = getNephewsNieces(selectedMember.id);
                const memberCousins = getCousins(selectedMember.id);

                const hasFamilyLinks = memberSpouses.length > 0 || memberCoParents.length > 0 ||
                  memberParents.length > 0 || memberChildren.length > 0 || memberGrandparents.length > 0 ||
                  memberGrandchildren.length > 0 || memberSiblings.length > 0 || memberUnclesAunts.length > 0 ||
                  memberNephewsNieces.length > 0 || memberCousins.length > 0;

                if (!hasFamilyLinks) {
                  return (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <p className="text-gray-500 text-sm italic">
                        Aucun lien de parenté enregistré
                      </p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {memberSpouses.length > 0 && (
                      <div className="bg-pink-50 border border-pink-200 rounded-lg p-3">
                        <h4 className="font-semibold text-pink-900 text-sm mb-3">
                          Conjoints/Mariés ({memberSpouses.length})
                        </h4>
                        <div className="space-y-2">
                          {memberSpouses.map(spouse => (
                            <button
                              key={spouse.id}
                              onClick={() => handleMemberPhotoClick(spouse)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-pink-100 rounded-lg transition-colors text-left"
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

                    {memberCoParents.length > 0 && (
                      <div className="bg-purple-50 border border-purple-200 rounded-lg p-3">
                        <h4 className="font-semibold text-purple-900 text-sm mb-3">
                          Co-parents ({memberCoParents.length})
                        </h4>
                        <div className="space-y-2">
                          {memberCoParents.map(coParent => (
                            <button
                              key={coParent.id}
                              onClick={() => handleMemberPhotoClick(coParent)}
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
                              onClick={() => handleMemberPhotoClick(parent)}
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

                    {memberChildren.length > 0 && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <h4 className="font-semibold text-blue-900 text-sm mb-3">
                          Enfants ({memberChildren.length})
                        </h4>
                        <div className="space-y-2">
                          {memberChildren.map(child => (
                            <button
                              key={child.id}
                              onClick={() => handleMemberPhotoClick(child)}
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

                    {memberGrandparents.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <h4 className="font-semibold text-amber-900 text-sm mb-3">
                          Grands-parents ({memberGrandparents.length})
                        </h4>
                        <div className="space-y-2">
                          {memberGrandparents.map(grandparent => (
                            <button
                              key={grandparent.id}
                              onClick={() => handleMemberPhotoClick(grandparent)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-amber-100 rounded-lg transition-colors text-left"
                            >
                              {grandparent.photo_url ? (
                                <img
                                  src={grandparent.photo_url}
                                  alt={`${grandparent.first_name} ${grandparent.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {grandparent.first_name} {grandparent.last_name}
                                </p>
                                {grandparent.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(grandparent.birth_date).getFullYear()}
                                    {grandparent.death_date && ` - Décédé(e) en ${new Date(grandparent.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberGrandchildren.length > 0 && (
                      <div className="bg-sky-50 border border-sky-200 rounded-lg p-3">
                        <h4 className="font-semibold text-sky-900 text-sm mb-3">
                          Petits-enfants ({memberGrandchildren.length})
                        </h4>
                        <div className="space-y-2">
                          {memberGrandchildren.map(grandchild => (
                            <button
                              key={grandchild.id}
                              onClick={() => handleMemberPhotoClick(grandchild)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-sky-100 rounded-lg transition-colors text-left"
                            >
                              {grandchild.photo_url ? (
                                <img
                                  src={grandchild.photo_url}
                                  alt={`${grandchild.first_name} ${grandchild.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {grandchild.first_name} {grandchild.last_name}
                                </p>
                                {grandchild.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(grandchild.birth_date).getFullYear()}
                                    {grandchild.death_date && ` - Décédé(e) en ${new Date(grandchild.death_date).getFullYear()}`}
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
                          Frères & Sœurs ({memberSiblings.length})
                        </h4>
                        <div className="space-y-2">
                          {memberSiblings.map(sibling => (
                            <button
                              key={sibling.id}
                              onClick={() => handleMemberPhotoClick(sibling)}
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

                    {memberUnclesAunts.length > 0 && (
                      <div className="bg-teal-50 border border-teal-200 rounded-lg p-3">
                        <h4 className="font-semibold text-teal-900 text-sm mb-3">
                          Oncles & Tantes ({memberUnclesAunts.length})
                        </h4>
                        <div className="space-y-2">
                          {memberUnclesAunts.map(uncleAunt => (
                            <button
                              key={uncleAunt.id}
                              onClick={() => handleMemberPhotoClick(uncleAunt)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-teal-100 rounded-lg transition-colors text-left"
                            >
                              {uncleAunt.photo_url ? (
                                <img
                                  src={uncleAunt.photo_url}
                                  alt={`${uncleAunt.first_name} ${uncleAunt.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {uncleAunt.first_name} {uncleAunt.last_name}
                                </p>
                                {uncleAunt.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(uncleAunt.birth_date).getFullYear()}
                                    {uncleAunt.death_date && ` - Décédé(e) en ${new Date(uncleAunt.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberNephewsNieces.length > 0 && (
                      <div className="bg-cyan-50 border border-cyan-200 rounded-lg p-3">
                        <h4 className="font-semibold text-cyan-900 text-sm mb-3">
                          Neveux & Nièces ({memberNephewsNieces.length})
                        </h4>
                        <div className="space-y-2">
                          {memberNephewsNieces.map(nephewNiece => (
                            <button
                              key={nephewNiece.id}
                              onClick={() => handleMemberPhotoClick(nephewNiece)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-cyan-100 rounded-lg transition-colors text-left"
                            >
                              {nephewNiece.photo_url ? (
                                <img
                                  src={nephewNiece.photo_url}
                                  alt={`${nephewNiece.first_name} ${nephewNiece.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {nephewNiece.first_name} {nephewNiece.last_name}
                                </p>
                                {nephewNiece.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(nephewNiece.birth_date).getFullYear()}
                                    {nephewNiece.death_date && ` - Décédé(e) en ${new Date(nephewNiece.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {memberCousins.length > 0 && (
                      <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                        <h4 className="font-semibold text-orange-900 text-sm mb-3">
                          Cousins & Cousines ({memberCousins.length})
                        </h4>
                        <div className="space-y-2">
                          {memberCousins.map(cousin => (
                            <button
                              key={cousin.id}
                              onClick={() => handleMemberPhotoClick(cousin)}
                              className="w-full flex items-center gap-3 p-2 hover:bg-orange-100 rounded-lg transition-colors text-left"
                            >
                              {cousin.photo_url ? (
                                <img
                                  src={cousin.photo_url}
                                  alt={`${cousin.first_name} ${cousin.last_name}`}
                                  className="w-12 h-12 object-cover rounded-full border-2 border-white shadow-sm"
                                />
                              ) : (
                                <div className="w-12 h-12 bg-gray-300 rounded-full border-2 border-white shadow-sm flex items-center justify-center flex-shrink-0">
                                  <User size={24} className="text-gray-600" />
                                </div>
                              )}
                              <div className="flex-1">
                                <p className="font-semibold text-gray-800">
                                  {cousin.first_name} {cousin.last_name}
                                </p>
                                {cousin.birth_date && (
                                  <p className="text-xs text-gray-600">
                                    Né(e) en {new Date(cousin.birth_date).getFullYear()}
                                    {cousin.death_date && ` - Décédé(e) en ${new Date(cousin.death_date).getFullYear()}`}
                                  </p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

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
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-semibold text-gray-500 uppercase flex items-center gap-1">
                  <MessageSquare size={14} />
                  Son Histoire
                </label>
                <button
                  onClick={() => setShowAddNoteForm(true)}
                  className="flex items-center gap-1 px-2 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors text-xs font-semibold"
                >
                  <Plus size={12} />
                  Modifier
                </button>
              </div>

              {(() => {
                const notesAboutMember = memberNotes.filter(note => note.about_member_id === selectedMember.id);

                if (notesAboutMember.length === 0) {
                  return (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-4">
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

      {showAddNoteForm && selectedMember && (
        <AddMemberNoteForm
          onClose={() => setShowAddNoteForm(false)}
          onSuccess={() => {
            setShowAddNoteForm(false);
            if (onNotesUpdate) {
              onNotesUpdate();
            }
          }}
          aboutMember={selectedMember}
          members={members}
        />
      )}
    </div>
  );
}