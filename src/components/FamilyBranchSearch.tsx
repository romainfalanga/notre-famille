import { useState, useRef, useEffect } from 'react';
import { Search, Home } from 'lucide-react';
import { FamilyMember } from '../lib/supabase';
import { getUniqueFamilyBranches, getMembersByLastName } from '../utils/treeBuilder';

interface FamilyBranchSearchProps {
  members: FamilyMember[];
  onSelectBranch: (lastName: string | null) => void;
  onSelectMember: (memberId: string | null) => void;
  currentBranch: string | null;
  currentMember: FamilyMember | null;
}

export function FamilyBranchSearch({
  members,
  onSelectBranch,
  onSelectMember,
  currentBranch,
  currentMember
}: FamilyBranchSearchProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const familyBranches = getUniqueFamilyBranches(members);

  const filteredBranches = familyBranches.filter(branch =>
    branch.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredMembers = searchTerm
    ? members.filter(m =>
        m.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        m.last_name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectBranch = (lastName: string) => {
    const branchMembers = getMembersByLastName(members, lastName);
    if (branchMembers.length > 0) {
      onSelectBranch(lastName);
      onSelectMember(branchMembers[0].id);
    }
    setSearchTerm(lastName);
    setIsOpen(false);
  };

  const handleSelectMember = (member: FamilyMember) => {
    onSelectBranch(member.last_name);
    onSelectMember(member.id);
    setSearchTerm(`${member.first_name} ${member.last_name}`);
    setIsOpen(false);
  };

  const handleReset = () => {
    onSelectBranch(null);
    onSelectMember(null);
    setSearchTerm('');
  };

  return (
    <div className="relative z-[60]" ref={dropdownRef}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 pointer-events-none z-10" size={18} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder="Rechercher une branche ou une personne..."
            className="w-full pl-10 pr-4 py-2 border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:outline-none transition-colors bg-white relative z-20"
          />
        </div>

        {(currentBranch || currentMember) && (
          <button
            onClick={handleReset}
            className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors font-semibold"
            title="Vue globale"
          >
            <Home size={18} />
            Vue globale
          </button>
        )}
      </div>

      {currentBranch && (
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span className="text-gray-600">Branche familiale:</span>
          <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full font-semibold">
            Famille {currentBranch}
          </span>
          {currentMember && (
            <>
              <span className="text-gray-400">›</span>
              <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full font-semibold">
                {currentMember.first_name} {currentMember.last_name}
              </span>
            </>
          )}
        </div>
      )}

      {isOpen && searchTerm && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white border-2 border-gray-200 rounded-lg shadow-xl max-h-96 overflow-y-auto z-[60]">
          {searchTerm && (
            <>
              {filteredMembers.length > 0 && (
                <div>
                  <div className="px-4 py-2 bg-gray-100 text-sm font-semibold text-gray-700 sticky top-0">
                    Personnes
                  </div>
                  {filteredMembers.map(member => (
                    <button
                      key={member.id}
                      onClick={() => handleSelectMember(member)}
                      className="w-full px-4 py-3 text-left hover:bg-blue-50 transition-colors border-b border-gray-100 last:border-b-0"
                    >
                      <div className="font-semibold text-gray-800">
                        {member.first_name} {member.last_name}
                      </div>
                      {member.birth_date && (
                        <div className="text-sm text-gray-500">
                          Né(e) en {new Date(member.birth_date).getFullYear()}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {filteredBranches.length > 0 && (
                <div>
                  <div className="px-4 py-2 bg-gray-100 text-sm font-semibold text-gray-700 sticky top-0">
                    Branches familiales
                  </div>
                  {filteredBranches.map(branch => {
                    const branchMembers = getMembersByLastName(members, branch);
                    return (
                      <button
                        key={branch}
                        onClick={() => handleSelectBranch(branch)}
                        className="w-full px-4 py-3 text-left hover:bg-green-50 transition-colors border-b border-gray-100 last:border-b-0"
                      >
                        <div className="font-semibold text-gray-800">Famille {branch}</div>
                        <div className="text-sm text-gray-500">
                          {branchMembers.length} membre{branchMembers.length > 1 ? 's' : ''}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredMembers.length === 0 && filteredBranches.length === 0 && (
                <div className="px-4 py-8 text-center text-gray-500">
                  Aucun résultat trouvé
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
