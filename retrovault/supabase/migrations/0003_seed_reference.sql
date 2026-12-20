-- Reference data only (platforms and genres). No games, no fabricated recommendation counts.
-- generation is left NULL for handhelds, computers and arcade; years are the first commercial release.
insert into public.platforms (slug, name, manufacturer, generation, release_year, category) values
 ('nes','NES','Nintendo',3,1983,'console'),
 ('snes','SNES','Nintendo',4,1990,'console'),
 ('n64','Nintendo 64','Nintendo',5,1996,'console'),
 ('gamecube','GameCube','Nintendo',6,2001,'console'),
 ('wii','Wii','Nintendo',7,2006,'console'),
 ('wii-u','Wii U','Nintendo',8,2012,'console'),
 ('game-boy','Game Boy','Nintendo',null,1989,'handheld'),
 ('game-boy-color','Game Boy Color','Nintendo',null,1998,'handheld'),
 ('game-boy-advance','Game Boy Advance','Nintendo',null,2001,'handheld'),
 ('nintendo-ds','Nintendo DS','Nintendo',null,2004,'handheld'),
 ('nintendo-3ds','Nintendo 3DS','Nintendo',null,2011,'handheld'),
 ('playstation','PlayStation','Sony',5,1994,'console'),
 ('playstation-2','PlayStation 2','Sony',6,2000,'console'),
 ('playstation-3','PlayStation 3','Sony',7,2006,'console'),
 ('psp','PlayStation Portable','Sony',null,2004,'handheld'),
 ('ps-vita','PlayStation Vita','Sony',null,2011,'handheld'),
 ('master-system','Master System','Sega',3,1985,'console'),
 ('mega-drive','Mega Drive/Genesis','Sega',4,1988,'console'),
 ('saturn','Sega Saturn','Sega',5,1994,'console'),
 ('dreamcast','Dreamcast','Sega',6,1998,'console'),
 ('game-gear','Game Gear','Sega',null,1990,'handheld'),
 ('xbox','Original Xbox','Microsoft',6,2001,'console'),
 ('xbox-360','Xbox 360','Microsoft',7,2005,'console'),
 ('atari-2600','Atari 2600','Atari',2,1977,'console'),
 ('atari-7800','Atari 7800','Atari',3,1986,'console'),
 ('atari-lynx','Atari Lynx','Atari',null,1989,'handheld'),
 ('neo-geo','Neo Geo','SNK',4,1990,'console'),
 ('neo-geo-pocket-color','Neo Geo Pocket Color','SNK',null,1999,'handheld'),
 ('pc-engine','PC Engine/TurboGrafx-16','NEC',4,1987,'console'),
 ('wonderswan','WonderSwan','Bandai',null,1999,'handheld'),
 ('wonderswan-color','WonderSwan Color','Bandai',null,2000,'handheld'),
 ('3do','3DO','Panasonic/The 3DO Company',5,1993,'console'),
 ('c64','Commodore 64','Commodore',null,1982,'computer'),
 ('amiga','Amiga','Commodore',null,1985,'computer'),
 ('dos','DOS','Microsoft',null,1981,'computer'),
 ('arcade','Arcade','Various',null,null,'arcade')
on conflict (slug) do nothing;

insert into public.genres (slug, name) values
 ('action','Action'),('adventure','Adventure'),('platformer','Platformer'),('racing','Racing'),
 ('fighting','Fighting'),('rpg','RPG'),('strategy','Strategy'),('puzzle','Puzzle'),
 ('simulation','Simulation'),('sports','Sports'),('horror','Horror'),('rhythm','Rhythm'),
 ('shooter','Shooter'),('sandbox','Sandbox')
on conflict (slug) do nothing;
