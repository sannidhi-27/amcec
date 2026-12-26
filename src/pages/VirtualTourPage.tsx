import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Compass,
  Camera,
  Navigation,
  ExternalLink,
  Layers,
  MapPin,
  Video,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { useNavStore } from '../store/useNavStore';

interface TourStop {
  id: string;
  title: string;
  category: 'Exterior' | 'Ground Floor' | 'Upper Floors' | 'Facilities';
  floor: number;
  roomId?: string;
  imageUrl?: string;
  description: string;
  highlights: string[];
  placeholderPath?: string;
}

const TOUR_STOPS: TourStop[] = [
  {
    id: 'aerial-overview',
    title: 'AMC Engineering College — Aerial Campus Overview',
    category: 'Exterior',
    floor: 0,
    imageUrl: 'amc_aerial.jpg',
    description:
      'Panoramic bird’s-eye photograph of AMC Engineering College along Bannerghatta Road, Bangalore featuring the Main Academic Block dome, Cricket Ground, Admin Block, Library, and Hostels.',
    highlights: ['Main Academic Dome Block', 'AMC-IGKA Cricket Ground', 'Green Campus Belt'],
  },
  {
    id: 'campus-3d-isometric',
    title: 'Campus Site Masterplan & Courtyard Layout',
    category: 'Exterior',
    floor: 0,
    imageUrl: 'amc_campus_3d_map.jpg',
    description:
      'Conceptual 3D campus layout connecting AMC Main Gate, Admin Block, Cricket & Basketball Courts, Canteen, Mechanical Wing, and Boys/Girls Hostels.',
    highlights: ['AMC Main Gate', 'Admin Block', 'Cricket & Basketball Grounds'],
  },
  {
    id: 'ground-entrance',
    title: 'Main Block Ground Floor Entrance Lobby',
    category: 'Ground Floor',
    floor: 0,
    roomId: 'room-exit-north',
    imageUrl: 'images/campus/entrance.jpg',
    description:
      'Primary academic building foyer opening directly onto the Central Ganesh Idol, Reception, and central elevator lobby.',
    highlights: ['Main Portico Entry', 'Ganesh Idol Atrium', 'Lift Core Ahead'],
  },
  {
    id: 'room-004-library',
    title: 'Room 004 — Central Library & Information Centre',
    category: 'Facilities',
    floor: 0,
    roomId: 'room_004_f0_2',
    imageUrl: 'images/campus/004.jpg',
    description:
      'Central Library & Reading Hall along the Ground Floor corridor providing technical textbooks, journals, and study spaces.',
    highlights: ['Reading Hall', 'Reference Catalog', 'Visitor Permitted'],
  },
  {
    id: 'physics-labs',
    title: 'Rooms 011 & 012 — Physics & Applied Physics Labs',
    category: 'Ground Floor',
    floor: 0,
    roomId: 'room_012_f0_1_col',
    imageUrl: 'images/campus/012.jpg',
    description:
      'First-year Engineering Physics and Sir C.V. Raman Applied Physics laboratories located on the right wing adjacent to the NCC room.',
    highlights: ['Applied Physics Lab 2 (012)', 'Physics Lab 1 (011)', 'NCC Office Nearby'],
  },
  {
    id: 'chemistry-labs',
    title: 'Rooms 002 & 005 — Engineering Chemistry Labs',
    category: 'Ground Floor',
    floor: 0,
    roomId: 'room_005_f0_3',
    imageUrl: 'images/campus/005.jpg',
    description:
      'Equipped Chemistry laboratories along the left corridor leading toward Room 001 and the First Floor spiral staircase.',
    highlights: ['Chemistry Lab 2 (005)', 'Chemistry Lab 1 (002)', 'Room 001 Office'],
  },
  {
    id: 'ground-amenities',
    title: 'Snack Vending Kiosk, Washrooms & Spiral Stairs',
    category: 'Facilities',
    floor: 0,
    roomId: 'room_vending_f0',
    imageUrl: 'images/campus/vending.jpg',
    description:
      'Student refreshment vending kiosk next to the Central Lift & Washrooms, plus direct Ground-to-First-Floor staircase access.',
    highlights: ['Snack Vending Machine', 'Ladies & Gents Washrooms', 'Direct Stairs to 1st Floor'],
  },
  {
    id: 'upper-floors-tour',
    title: 'First to Sixth Floors — CSE, ISE, ECE & Seminar Hall',
    category: 'Upper Floors',
    floor: 2,
    roomId: 'room_224_f2_3_col',
    placeholderPath: 'public/images/campus/floor_1_6_panorama.jpg',
    description:
      'Upper academic wings (ECE on Floor 1, CSE/ISE on Floor 2, Lecture Halls on Floors 3–5, and the 6th Floor Seminar Hall). Upload official 360° or floor photos into the folder path below when captured.',
    highlights: ['Central Circular Core (G–4F)', 'CSE & ISE HOD Offices', '6th Floor Seminar Hall'],
  },
];

export const VirtualTourPage: React.FC = () => {
  const navigate = useNavigate();
  const { setDestinationRoomId, setSelectedFloor, setStartNodeId } = useNavStore();
  const [selectedStop, setSelectedStop] = useState<TourStop>(TOUR_STOPS[0]);
  const [galleryIdx, setGalleryIdx] = useState(0);

  const realCampusGallery = [
    { label: 'Entrance', img: 'images/campus/entrance.jpg' },
    { label: '012 Physics Lab', img: 'images/campus/012.jpg' },
    { label: '011 Physics Lab', img: 'images/campus/011.jpg' },
    { label: 'Room 010', img: 'images/campus/010.jpg' },
    { label: 'Room 009', img: 'images/campus/009.jpg' },
    { label: 'Room 007', img: 'images/campus/007.jpg' },
    { label: '005 Chem Lab', img: 'images/campus/005.jpg' },
    { label: '004 Library', img: 'images/campus/004.jpg' },
    { label: '002 Chem Lab', img: 'images/campus/002.jpg' },
    { label: 'Room 001', img: 'images/campus/001.jpg' },
    { label: 'Vending Kiosk', img: 'images/campus/vending.jpg' },
    { label: 'Stairs to 1F', img: 'images/campus/stairs.jpg' },
    { label: 'Washroom', img: 'images/campus/washroom.jpg' },
    { label: 'Campus Exit', img: 'images/campus/exit.jpg' },
  ];

  const handleNavigateStop = (stop: TourStop) => {
    setStartNodeId('node_exit_north', 'Ground Floor Entrance');
    setSelectedFloor(stop.floor);
    if (stop.roomId) {
      setDestinationRoomId(stop.roomId, stop.title);
      navigate('/navigate');
    } else {
      navigate('/campus');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Header inspired by modern university virtual tours */}
      <div className="bg-gradient-to-r from-[#0B173D] via-[#13255E] to-[#2B1B61] text-white px-4 lg:px-8 py-8 border-b border-blue-900/50">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-blue-300 uppercase tracking-wider flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-violet-300" />
              <span>AMC ENGINEERING COLLEGE • VIRTUAL CAMPUS TOUR</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-heading font-extrabold mt-1">
              Explore AMC Bangalore Virtually
            </h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Walk through real AMC Engineering College grounds, laboratories, library, and academic floors with verified photographs and direct 3D navigation links.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href="https://www.bing.com/videos/riverview/relatedvideo?q=amc+college+full+campus+drone+view"
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-lg"
            >
              <Video className="w-4 h-4" />
              <span>AMC Drone Video Reference</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <Link
              to="/campus"
              className="px-4 py-2.5 rounded-xl bg-white text-[#0B173D] font-bold text-xs flex items-center gap-2 shadow-lg"
            >
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Open 3D Campus</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Tour Stop Selector */}
        <div className="lg:col-span-4 space-y-2.5">
          <div className="text-xs font-mono font-bold text-slate-500 uppercase px-1">
            Campus Tour Stops ({TOUR_STOPS.length})
          </div>
          {TOUR_STOPS.map((stop) => {
            const active = selectedStop.id === stop.id;
            return (
              <button
                key={stop.id}
                onClick={() => setSelectedStop(stop)}
                className={`w-full p-4 rounded-2xl border text-left transition-all ${
                  active
                    ? 'bg-[#0B173D] text-white border-[#0B173D] shadow-lg'
                    : 'bg-white hover:bg-blue-50 text-slate-900 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                  <span className={active ? 'text-violet-300' : 'text-violet-700 font-bold'}>
                    {stop.category}
                  </span>
                  <span className={active ? 'text-blue-200' : 'text-slate-500'}>
                    {stop.floor === 0 ? 'Ground' : `Floor ${stop.floor}`}
                  </span>
                </div>
                <div className="font-heading font-bold text-sm">{stop.title}</div>
              </button>
            );
          })}
        </div>

        {/* Right: Featured Stop Viewer & Verified Photo Strip */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-lg">
            {/* Image or Clearly Labelled 360° Placeholder Stage */}
            <div className="relative aspect-video bg-[#0B173D] flex items-center justify-center overflow-hidden">
              {selectedStop.imageUrl ? (
                <img
                  src={`${import.meta.env.BASE_URL}${selectedStop.imageUrl}`}
                  alt={selectedStop.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="text-center p-8 space-y-3 max-w-md text-white">
                  <div className="w-14 h-14 rounded-2xl bg-violet-500/20 border border-violet-400/50 flex items-center justify-center mx-auto">
                    <Upload className="w-7 h-7 text-violet-300" />
                  </div>
                  <div className="text-xs font-mono text-amber-300 font-bold uppercase">
                    360° / Floor Photograph Placeholder
                  </div>
                  <div className="text-sm font-bold">{selectedStop.title}</div>
                  <p className="text-xs text-slate-300">
                    Actual upper-floor 360° photos have not been supplied yet. Upload real AMC photos to{' '}
                    <code className="text-cyan-300">{selectedStop.placeholderPath}</code> when captured.
                  </p>
                </div>
              )}

              <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#0B173D]/90 border border-white/20 text-white text-[11px] font-mono flex items-center gap-1.5 backdrop-blur-md">
                <MapPin className="w-3.5 h-3.5 text-cyan-300" />
                <span>AMC Engineering College, Bangalore</span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-xl font-heading font-extrabold text-[#0B173D]">
                  {selectedStop.title}
                </h2>
                <button
                  onClick={() => handleNavigateStop(selectedStop)}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-bold flex items-center gap-2 shrink-0"
                >
                  <Navigation className="w-4 h-4" />
                  <span>Walk Here in Indoor 3D</span>
                </button>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{selectedStop.description}</p>

              <div className="flex flex-wrap gap-2">
                {selectedStop.highlights.map((h) => (
                  <span
                    key={h}
                    className="px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700"
                  >
                    ✓ {h}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Verified Real Ground Floor Walkthrough Photo Strip */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#0B173D] flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-blue-600" />
                <span>Verified Real AMC Ground Floor Photos ({realCampusGallery.length})</span>
              </h3>
              <Link to="/camera-explore" className="text-xs font-semibold text-violet-700 hover:underline flex items-center gap-1">
                <Camera className="w-3.5 h-3.5" />
                <span>Try Live Camera Explore →</span>
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
              {realCampusGallery.map((g, i) => (
                <button
                  key={g.img}
                  onClick={() => {
                    setGalleryIdx(i);
                    setSelectedStop({
                      id: `photo-${i}`,
                      title: `AMC Campus Photo — ${g.label}`,
                      category: 'Ground Floor',
                      floor: 0,
                      imageUrl: g.img,
                      description: `Authentic AMC Engineering College photograph captured on site at ${g.label}.`,
                      highlights: ['Verified On-Site Photo', 'Ground Floor'],
                    });
                  }}
                  className={`rounded-xl overflow-hidden border text-left transition-all ${
                    galleryIdx === i ? 'ring-2 ring-blue-600 border-blue-600' : 'border-slate-200 hover:border-blue-400'
                  }`}
                >
                  <div className="aspect-[4/3] bg-slate-100">
                    <img
                      src={`${import.meta.env.BASE_URL}${g.img}`}
                      alt={g.label}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-1.5 text-[10px] font-mono font-bold text-slate-700 truncate text-center bg-white">
                    {g.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
