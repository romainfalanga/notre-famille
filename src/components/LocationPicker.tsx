import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { MapPin, Search } from 'lucide-react';

interface LocationPickerProps {
  onLocationSelect: (data: {
    name: string;
    latitude: number;
    longitude: number;
  }) => void;
  initialLocation?: {
    name?: string;
    latitude?: number;
    longitude?: number;
  };
}

interface SearchResult {
  display_name: string;
  lat: string;
  lon: string;
  type: string;
}

function LocationMarker({ position, onPositionChange }: {
  position: [number, number];
  onPositionChange: (pos: [number, number]) => void;
}) {
  useMapEvents({
    click(e) {
      onPositionChange([e.latlng.lat, e.latlng.lng]);
    },
  });

  const icon = L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        background-color: #ef4444;
        width: 32px;
        height: 32px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        border: 3px solid white;
        box-shadow: 0 4px 6px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        <div style="
          transform: rotate(45deg);
          color: white;
          font-size: 18px;
          margin-top: -4px;
        ">📍</div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
  });

  return <Marker position={position} icon={icon} />;
}

export function LocationPicker({ onLocationSelect, initialLocation }: LocationPickerProps) {
  const [searchQuery, setSearchQuery] = useState(initialLocation?.name || '');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [position, setPosition] = useState<[number, number]>(
    initialLocation?.latitude && initialLocation?.longitude
      ? [initialLocation.latitude, initialLocation.longitude]
      : [46.603354, 1.888334]
  );
  const [selectedLocationName, setSelectedLocationName] = useState(initialLocation?.name || '');
  const searchTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (searchQuery.length < 2) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5&addressdetails=1`
        );
        const data = await response.json();
        setSearchResults(data);
        setShowResults(true);
      } catch (error) {
        console.error('Error searching location:', error);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  const handleResultClick = (result: SearchResult) => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    setPosition([lat, lon]);
    setSearchQuery(result.display_name);
    setSelectedLocationName(result.display_name);
    setShowResults(false);
    onLocationSelect({
      name: result.display_name,
      latitude: lat,
      longitude: lon,
    });
  };

  const handleMapClick = async (newPosition: [number, number]) => {
    setPosition(newPosition);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${newPosition[0]}&lon=${newPosition[1]}`
      );
      const data = await response.json();
      const locationName = data.display_name || `${newPosition[0].toFixed(4)}, ${newPosition[1].toFixed(4)}`;
      setSearchQuery(locationName);
      setSelectedLocationName(locationName);
      onLocationSelect({
        name: locationName,
        latitude: newPosition[0],
        longitude: newPosition[1],
      });
    } catch (error) {
      console.error('Error reverse geocoding:', error);
      const locationName = `${newPosition[0].toFixed(4)}, ${newPosition[1].toFixed(4)}`;
      setSearchQuery(locationName);
      setSelectedLocationName(locationName);
      onLocationSelect({
        name: locationName,
        latitude: newPosition[0],
        longitude: newPosition[1],
      });
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher une ville, un pays..."
            className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
          />
        </div>

        {showResults && searchResults.length > 0 && (
          <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
            {searchResults.map((result, index) => (
              <button
                key={index}
                onClick={() => handleResultClick(result)}
                className="w-full px-4 py-3 text-left hover:bg-blue-50 transition-colors border-b border-gray-100 last:border-b-0"
              >
                <div className="flex items-start gap-2">
                  <MapPin size={16} className="text-blue-600 mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-800 truncate">
                      {result.display_name.split(',')[0]}
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      {result.display_name}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {isSearching && (
          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
            <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
          </div>
        )}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
        <p className="text-sm text-blue-800">
          <strong>Astuce:</strong> Tapez le nom d'un lieu ou cliquez directement sur la carte
        </p>
      </div>

      <div className="border-2 border-gray-300 rounded-lg overflow-hidden" style={{ height: '400px' }}>
        <MapContainer
          center={position}
          zoom={6}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <LocationMarker position={position} onPositionChange={handleMapClick} />
        </MapContainer>
      </div>

      {selectedLocationName && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
          <div className="flex items-start gap-2">
            <MapPin size={16} className="text-green-600 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-gray-800">Lieu sélectionné:</p>
              <p className="text-sm text-gray-600">{selectedLocationName}</p>
              <p className="text-xs text-gray-500 mt-1">
                {position[0].toFixed(6)}, {position[1].toFixed(6)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
