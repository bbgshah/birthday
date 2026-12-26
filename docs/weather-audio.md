# Weather and party locomotion audio

Outdoor wind follows the same epoch-based gust field used by garden/weather animation; rain uses the existing single diffuse two-band ambience source, continuously attenuated through interiors and null in the basement. The A/V setting *Distant Thunder* is off by default. It routes optional heavy-rain rolls to the ambience category, at a shared deterministic weather-cycle phase. There is no replay of a missed event after returning to a tab and no extra network packet.

Remote avatars synthesize local spatial footstep contacts from accepted, interpolated movement instead of synchronizing audio samples. Surface classification uses the existing room layouts; footsteps resolve to stone, turf, gravel, wood, carpet or steel. Seating, stale poses, large corrections/teleports, distant or cross-floor avatars and hidden tabs are silent. A 115 ms aggregate gate permits at most two nearest contacts on desktop or one on mobile. Contact gain and cooldown are bounded.

This release is runtime audio/preferences/network integration only. The six authored lighting scenes, their guest-patch authority, shared power and all baked assets are unchanged. Three layout modules have only equivalent explicit TypeScript import suffixes to support Node test imports.
