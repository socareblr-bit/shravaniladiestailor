import React, { useEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMapView,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { Navigation, MapPin, Eye, Share2, ShieldCheck, Compass } from 'lucide-react';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { LiveLocationRecord, SHOP_INFO } from '../types';

interface LiveMapScreenProps {
  uid?: string;
  displayName: string;
  onLocationBroadcast?: (lat: number, lng: number, isSharing: boolean) => void;
  onRequireAuth: () => void;
}

const ShopMarkerWithInfo: React.FC = () => {
  const [open, setOpen] = useState(true);
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: SHOP_INFO.lat, lng: SHOP_INFO.lng }}
        title={SHOP_INFO.name}
        onClick={() => setOpen(true)}
      >
        <Pin background="#B81D5E" borderColor="#7B1C4C" glyphColor="#FDF8F5" scale={1.25} />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={230} onCloseClick={() => setOpen(false)}>
          <div className="space-y-1 p-1 text-xs text-slate-900">
            <p className="font-bold text-rose-800">{SHOP_INFO.name}</p>
            <p>{SHOP_INFO.address}</p>
            <p className="font-semibold">{SHOP_INFO.phone}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const UserLocationMarker: React.FC<{ loc: LiveLocationRecord; isSelf: boolean }> = ({
  loc,
  isSelf,
}) => {
  const [open, setOpen] = useState(false);
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: loc.lat, lng: loc.lng }}
        title={loc.displayName}
        onClick={() => setOpen(true)}
      >
        <Pin
          background={isSelf ? '#0F766E' : '#C2881E'}
          borderColor={isSelf ? '#0D5E58' : '#8C6213'}
          glyphColor="#FFFFFF"
          scale={1.05}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={200} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-xs text-slate-900">
            <p className="font-bold">{isSelf ? `${loc.displayName} (You)` : loc.displayName}</p>
            <p className="text-slate-600 tabular-nums">
              {loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
            </p>
            <p className="text-slate-500">Accuracy ~{Math.round(loc.accuracy)}m</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const LiveMapScreen: React.FC<LiveMapScreenProps> = ({
  uid,
  displayName,
  onLocationBroadcast,
  onRequireAuth,
}) => {
  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [viewMode, setViewMode] = useState<'interactive' | 'street360'>('interactive');
  const [sharing, setSharing] = useState(false);
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [peers, setPeers] = useState<LiveLocationRecord[]>([]);

  useEffect(() => {
    if (!uid) {
      setPeers([]);
      return;
    }
    const q = query(collection(db, 'locations'), where('isSharing', '==', true));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            displayName: String(data.displayName || 'Guest'),
            lat: Number(data.lat || 0),
            lng: Number(data.lng || 0),
            accuracy: Number(data.accuracy || 0),
            isSharing: Boolean(data.isSharing),
            updatedAtMs: data.updatedAt?.toMillis?.() ?? 0,
          };
        });
        setPeers(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'locations');
      },
    );
    return unsub;
  }, [uid]);

  const shareCurrentLocation = () => {
    if (!uid) {
      onRequireAuth();
      return;
    }
    setLocError(null);
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy || 0,
        };
        setMyCoords(coords);
        setSharing(true);
        try {
          await setDoc(doc(db, 'locations', uid), {
            uid,
            displayName: (displayName || 'Guest').slice(0, 80),
            lat: coords.lat,
            lng: coords.lng,
            accuracy: coords.accuracy,
            isSharing: true,
            updatedAt: serverTimestamp(),
          });
          onLocationBroadcast?.(coords.lat, coords.lng, true);
        } catch (err) {
          setLocError(handleFirestoreError(err, OperationType.WRITE, `locations/${uid}`));
        }
      },
      (err) => {
        setLocError(err.message || 'Location permission denied. Enable GPS to share.');
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  };

  const stopSharingLocation = async () => {
    if (!uid) return;
    setSharing(false);
    setMyCoords(null);
    try {
      await deleteDoc(doc(db, 'locations', uid));
      onLocationBroadcast?.(SHOP_INFO.lat, SHOP_INFO.lng, false);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `locations/${uid}`);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-teal uppercase">
            Live Location &amp; Virtual Tour
          </p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-ink md:text-4xl">
            Interactive Boutique Map
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Explore our KS Town shop pin, opt-in live customer locations, and the 360° street storefront tour.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('interactive')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              viewMode === 'interactive'
                ? 'bg-brand text-white shadow-sm'
                : 'border border-border bg-surface text-ink hover:border-brand'
            }`}
          >
            <Compass className="h-4 w-4" />
            <span>Interactive Map</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('street360')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              viewMode === 'street360'
                ? 'bg-brand text-white shadow-sm'
                : 'border border-border bg-surface text-ink hover:border-brand'
            }`}
          >
            <Eye className="h-4 w-4" />
            <span>360° Shop View</span>
          </button>
        </div>
      </div>

      {/* Opt-In Controls Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal" />
          <div className="text-xs">
            <p className="font-bold text-ink">Opt-In Location Privacy</p>
            <p className="text-ink-muted">
              Your coordinates are never shared until you tap “Share My Live Location” and can be removed instantly.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {sharing ? (
            <button
              type="button"
              onClick={stopSharingLocation}
              className="rounded-xl border border-danger px-4 py-2 text-xs font-semibold text-danger hover:bg-danger/10"
            >
              Stop Sharing
            </button>
          ) : (
            <button
              type="button"
              onClick={shareCurrentLocation}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
            >
              <Navigation className="h-3.5 w-3.5" />
              <span>Share My Live Location</span>
            </button>
          )}
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${SHOP_INFO.lat},${SHOP_INFO.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-semibold text-ink hover:border-brand"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span>Directions</span>
          </a>
        </div>
      </div>

      {locError && (
        <p className="rounded-xl bg-danger/10 px-4 py-2.5 text-xs text-danger">{locError}</p>
      )}

      {/* Map / Street View Canvas */}
      <div className="h-[460px] w-full overflow-hidden rounded-3xl border border-border bg-surface shadow-md">
        {viewMode === 'street360' ? (
          <iframe
            title="Shravani Ladies Tailor 360 Virtual Shop View"
            src={SHOP_INFO.streetViewEmbedUrl}
            className="h-full w-full border-0"
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : mapsApiKey ? (
          <APIProvider apiKey={mapsApiKey} libraries={['marker']} language="en" region="IN">
            <GoogleMapView
              mapId="DEMO_MAP_ID"
              defaultZoom={15}
              defaultCenter={myCoords ? { lat: myCoords.lat, lng: myCoords.lng } : { lat: SHOP_INFO.lat, lng: SHOP_INFO.lng }}
              gestureHandling="greedy"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              className="h-full w-full"
            >
              <ShopMarkerWithInfo />
              {peers.map((loc) => (
                <UserLocationMarker key={loc.uid} loc={loc} isSelf={loc.uid === uid} />
              ))}
            </GoogleMapView>
          </APIProvider>
        ) : (
          <iframe
            title="Shravani Ladies Tailor Map"
            src={SHOP_INFO.mapEmbedUrl}
            className="h-full w-full border-0"
            loading="lazy"
            allowFullScreen
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}
      </div>

      {/* Active Shared Locations List */}
      <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-bold text-ink">Pins on Map</h2>
          <span className="text-xs text-ink-muted tabular-nums">
            {peers.length + 1} visible
          </span>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-brand/30 bg-brand-soft/40 p-3">
            <MapPin className="h-5 w-5 shrink-0 text-brand" />
            <div className="min-w-0 text-xs">
              <p className="truncate font-bold text-ink">{SHOP_INFO.name}</p>
              <p className="truncate text-ink-muted tabular-nums">
                {SHOP_INFO.lat.toFixed(5)}, {SHOP_INFO.lng.toFixed(5)}
              </p>
            </div>
          </div>

          {peers.map((p) => (
            <div
              key={p.uid}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface-elevated p-3"
            >
              <Navigation
                className={`h-4 w-4 shrink-0 ${p.uid === uid ? 'text-teal' : 'text-gold'}`}
              />
              <div className="min-w-0 text-xs">
                <p className="truncate font-bold text-ink">
                  {p.displayName} {p.uid === uid ? '(You)' : ''}
                </p>
                <p className="truncate text-ink-muted tabular-nums">
                  {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
