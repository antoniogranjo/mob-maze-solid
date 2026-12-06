import { CharacterConfig, CharacterId } from './types';

export const CHARACTERS: CharacterConfig[] = [
  {
    id: 'snake',
    name: 'Solid Snake',
    shortName: 'SNAKE',
    origin: 'MGS PSX',
    accentColor: '#58f2b0',
    sleeveColor: 0x73808c,
    gloveColor: 0x202730
  },
  {
    id: 'steve',
    name: 'Steve',
    shortName: 'STEVE',
    origin: 'Minecraft',
    accentColor: '#38bdf8',
    sleeveColor: 0x00a8a8,
    gloveColor: 0xb88463
  },
  {
    id: 'garrett',
    name: 'El Basurero',
    shortName: 'GARRETT',
    origin: 'Peli Minecraft',
    accentColor: '#f472b6',
    sleeveColor: 0xe64d94,
    gloveColor: 0x262626
  },
  {
    id: 'vegeta',
    name: 'Vegeta',
    shortName: 'VEGETA',
    origin: 'DBZ · Cell',
    accentColor: '#facc15',
    sleeveColor: 0x1b3a8a,
    gloveColor: 0xf1f5f9
  },
  {
    id: 'alex',
    name: 'Alex',
    shortName: 'ALEX',
    origin: 'Minecraft',
    accentColor: '#4ade80',
    sleeveColor: 0x5ea338,
    gloveColor: 0xe0b28e
  },
  {
    id: 'ninja',
    name: 'Cyborg Ninja',
    shortName: 'GRAY FOX',
    origin: 'MGS PSX',
    accentColor: '#fb923c',
    sleeveColor: 0x45586b,
    gloveColor: 0xd96b27
  }
];

export function getCharacterById(id: CharacterId): CharacterConfig {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}
