// 모든 악곡 모음.
import type { MusicId } from '../ids';
import type { TrackDef } from '../score';
import { boss, lobby, result, title } from './hub';
import { crystal, desert, forest, forge, ice } from './arenasA';
import { brass, coral, gothic, sky, storm } from './arenasB';
import { alchemy, astral, crypt, library, rift } from './arenasC';

export const TRACKS: Record<MusicId, TrackDef> = { title, lobby, boss, result, forge, ice, desert, crystal, forest, brass, gothic, sky, coral, storm, crypt, rift, library, astral, alchemy };
