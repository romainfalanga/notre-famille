import { useState, useRef, useEffect } from 'react';
import { useFamilyData } from './hooks/useFamilyData';
import { FamilyTreeViewNew } from './components/FamilyTreeViewNew';
import { AddMemberForm } from './components/AddMemberForm';
import { EditMemberForm } from './components/EditMemberForm';
import { EditFamilyHistoryForm } from './components/EditFamilyHistoryForm';
import { FamilyBranchSearch } from './components/FamilyBranchSearch';
import { Settings, UserPlus, UserCog, ChevronDown, Loader, BookOpen } from 'lucide-react';
import { FamilyMember } from './lib/supabase';

function App() {
  const [showAddMember, setShowAddMember] = useState(false);
  const [showEditMember, setShowEditMember] = useState(false);
  const [showEditFamilyHistory, setShowEditFamilyHistory] = useState(false);
  const [editingMember, setEditingMember] = useState<FamilyMember | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [showModifyDropdown, setShowModifyDropdown] = useState(false);
  const [focusedBranch, setFocusedBranch] = useState<string | null>(null);
  const [focusedMemberId, setFocusedMemberId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'descendants' | 'ancestors2'>('ancestors2');
  const { members, relationships, locations, histories, memberNotes, loading, refetch } = useFamilyData();

  const focusedMember = focusedMemberId ? members.find(m => m.id === focusedMemberId) : null;
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowModifyDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSuccess = () => {
    refetch();
  };

  const handleEditMemberSelect = (member: FamilyMember) => {
    setEditingMember(member);
    setShowEditMember(true);
    setEditMode(false);
  };

  const handleMemberClick = (member: FamilyMember) => {
    if (!editMode) {
      setFocusedBranch(member.last_name);
      setFocusedMemberId(member.id);
    }
  };

  const handleModifyMenuClick = (action: 'add-member' | 'edit-member' | 'edit-family-history') => {
    setShowModifyDropdown(false);
    if (action === 'add-member') {
      setShowAddMember(true);
    } else if (action === 'edit-member') {
      setEditMode(true);
    } else if (action === 'edit-family-history') {
      setShowEditFamilyHistory(true);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <div className="text-center">
          <Loader size={48} className="animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Chargement de l'arbre généalogique...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="bg-white border-b border-gray-200 shadow-sm relative z-[70]">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src="/family-tree-logo.jpg"
                alt="Logo Arbre Généalogique"
                className="w-12 h-12 object-cover rounded-lg shadow-md"
              />
              <div>
                <h1 className="text-2xl font-bold text-gray-800">Arbre Généalogique</h1>
                <p className="text-sm text-gray-500">
                  {focusedMember ? `Famille de ${focusedMember.first_name} ${focusedMember.last_name}` : 'Explorez votre histoire familiale'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setShowModifyDropdown(!showModifyDropdown)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold"
                >
                  <Settings size={18} />
                  Modifier l'arbre
                  <ChevronDown size={16} className={`transition-transform ${showModifyDropdown ? 'rotate-180' : ''}`} />
                </button>

                {showModifyDropdown && (
                  <div className="absolute right-0 mt-2 w-64 bg-white border-2 border-gray-200 rounded-lg shadow-xl z-[100]">
                    <button
                      onClick={() => handleModifyMenuClick('add-member')}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-blue-50 transition-colors text-left border-b border-gray-100"
                    >
                      <UserPlus size={18} className="text-blue-600" />
                      <div>
                        <div className="font-semibold text-gray-800">Ajouter un membre</div>
                        <div className="text-xs text-gray-500">Ajouter une personne à l'arbre</div>
                      </div>
                    </button>

                    <button
                      onClick={() => handleModifyMenuClick('edit-member')}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-amber-50 transition-colors text-left border-b border-gray-100"
                    >
                      <UserCog size={18} className="text-amber-600" />
                      <div>
                        <div className="font-semibold text-gray-800">Modifier un membre</div>
                        <div className="text-xs text-gray-500">Sélectionnez un membre à modifier</div>
                      </div>
                    </button>

                    <button
                      onClick={() => handleModifyMenuClick('edit-family-history')}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-orange-50 transition-colors text-left"
                    >
                      <BookOpen size={18} className="text-orange-600" />
                      <div>
                        <div className="font-semibold text-gray-800">Modifier une famille</div>
                        <div className="text-xs text-gray-500">Écrire l'histoire d'un nom de famille</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>

              {editMode && (
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-800 rounded-lg font-semibold">
                  <UserCog size={18} />
                  Mode édition: cliquez sur un membre
                  <button
                    onClick={() => setEditMode(false)}
                    className="ml-2 text-amber-600 hover:text-amber-800"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <FamilyBranchSearch
              members={members}
              onSelectBranch={setFocusedBranch}
              onSelectMember={setFocusedMemberId}
              currentBranch={focusedBranch}
              currentMember={focusedMember || null}
            />

          </div>
        </div>
      </header>

      <main className="flex-1 overflow-hidden relative z-10">
        <FamilyTreeViewNew
          members={members}
          relationships={relationships}
          histories={histories}
          locations={locations}
          memberNotes={memberNotes}
          focusedMemberId={focusedMemberId}
          viewMode={viewMode === 'ancestors2' ? 'ancestors' : 'descendants'}
          onMemberClick={handleMemberClick}
          editMode={editMode}
          onEditMemberSelect={handleEditMemberSelect}
          onNotesUpdate={handleSuccess}
        />
      </main>

      {showAddMember && (
        <AddMemberForm
          onClose={() => setShowAddMember(false)}
          onSuccess={handleSuccess}
          members={members}
          locations={locations}
        />
      )}

      {showEditMember && editingMember && (
        <EditMemberForm
          member={editingMember}
          onClose={() => {
            setShowEditMember(false);
            setEditingMember(null);
          }}
          onSuccess={handleSuccess}
          members={members}
          locations={locations}
          relationships={relationships}
        />
      )}

      {showEditFamilyHistory && (
        <EditFamilyHistoryForm
          onClose={() => setShowEditFamilyHistory(false)}
          onSuccess={handleSuccess}
          members={members}
          histories={histories}
        />
      )}
    </div>
  );
}

export default App;
