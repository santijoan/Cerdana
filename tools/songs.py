# Cançons del bingo musical (melodies tradicionals / domini públic), sintetitzades
# Ús: python3 tools/songs.py  -> public/audio/bingo/<id>.mp3
import os, sys
os.environ.setdefault('MUSIC_OUT', 'public/audio/bingo')
sys.path.insert(0, os.path.dirname(__file__))
from music import *

CH = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10]}
def chord(sym):
    root = sym[:2] if len(sym) > 1 and sym[1] in '#b' else sym[:1]
    q = sym[len(root):]
    r = 12 * 3 + NOTE[root]
    return [r + i for i in CH.get(q, CH[''])]

# (id, bpm, compàs, anacrusi en temps, estil, melodia "nota:durada", acords per compàs)
SONGS = [
 ('jingle', 150, 4, 0, 'xmas', 'B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 B4:1 A4:1 A4:1 B4:1 A4:2 D5:2 B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 D5:1 D5:1 C5:1 A4:1 G4:4', 'G G G G C G A7 D7 G G G G C G D7 G'),
 ('santanit', 105, 3, 0, 'soft', 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3', 'C C C C G7 G7 C C F F C C'),
 ('wewish', 160, 3, 1, 'xmas', 'D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 C4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 F#4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2', 'G C A7 D B7 Em C G'),
 ('joy', 100, 4, 0, 'brass', 'D5:2 C#5:1.5 B4:.5 A4:3 G4:1 F#4:2 E4:2 D4:3 A4:1 B4:3 B4:1 C#5:3 C#5:1 D5:7', 'D D A D D A7 A7 D'),
 ('deck', 130, 4, 0, 'xmas', 'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2 C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2', 'F F C7 F F F C7 F'),
 ('arbre', 100, 3, 1, 'soft', 'C4:1 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:1 C4:1 F4:.75 F4:.25 F4:1.5 G4:.5 A4:.75 A4:.25 A4:1.5 A4:.5 G4:.5 A4:.5 Bb4:1 E4:1 G4:1 F4:2', 'F F C7 C7F F F C7 F'),
 ('jaume', 120, 4, 0, 'party', 'C4:1 D4:1 E4:1 C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 E4:1 F4:1 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4:1 C4:1 G4:.5 A4:.5 G4:.5 F4:.5 E4:1 C4:1 C4:1 G3:1 C4:2 C4:1 G3:1 C4:2', 'C C C C C C C C'),
 ('aniversari', 110, 3, 1, 'party', 'G4:.75 G4:.25 A4:1 G4:1 C5:1 B4:2 G4:.75 G4:.25 A4:1 G4:1 D5:1 C5:2 G4:.75 G4:.25 G5:1 E5:1 C5:1 B4:1 A4:1 F5:.75 F5:.25 E5:1 C5:1 D5:1 C5:3', 'C G7 G7 C C F C G7 C'),
 ('alegria', 120, 4, 0, 'brass', 'E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 E4:1.5 D4:.5 D4:2 E4:1 E4:1 F4:1 G4:1 G4:1 F4:1 E4:1 D4:1 C4:1 C4:1 D4:1 E4:1 D4:1.5 C4:.5 C4:2', 'C G7 C G7 C G7 C G7C'),
 ('elisa', 140, 3, 0, 'piano', 'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5 E4:.5 G#4:.5 B4:.5 C5:1.5 E4:.5 E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1.5 C4:.5 E4:.5 A4:.5 B4:1.5 E4:.5 C5:.5 B4:.5 A4:3', 'Am Am Am E Am Am Am Am Am E Am'),
 ('bressol', 90, 3, 1, 'soft', 'E4:.5 E4:.5 G4:3 E4:.5 E4:.5 G4:2 E4:.5 G4:.5 C5:1 B4:1.5 A4:.5 A4:1 G4:1 D4:.5 E4:.5 F4:1 D4:1 D4:.5 E4:.5 F4:2 D4:.5 F4:.5 B4:.5 A4:.5 G4:1 B4:1 C5:3', 'C C C F C G7 G7 G7 C'),
 ('cucaracha', 160, 4, 1.5, 'party', 'C4:.5 C4:.5 C4:.5 F4:1.5 A4:1.5 C4:.5 C4:.5 C4:.5 F4:1.5 A4:2.5 F4:1 F4:.5 E4:.5 E4:.5 D4:.5 D4:.5 C4:2.5 C4:.5 C4:.5 C4:.5 E4:1.5 G4:1.5 C4:.5 C4:.5 C4:.5 E4:1.5 G4:2.5 C5:1 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 F4:2.5', 'F F F C C C7 C7 C7 F'),
 ('nupcial', 72, 4, 1, 'brass', 'C4:1 F4:.75 F4:.25 F4:2 C4:1 G4:.75 E4:.25 F4:2 C4:1 F4:.75 Bb4:.25 Bb4:1 A4:.75 G4:.25 F4:.75 E4:.25 F4:.75 G4:.25 F4:3', 'F C7 F Bb C7 F'),
 ('hark', 110, 4, 0, 'brass', 'D4:1 G4:1 G4:1.5 F#4:.5 G4:1 B4:1 B4:1 A4:1 D5:1 D5:1 D5:1.5 C5:.5 B4:1 A4:1 B4:2 D4:1 G4:1 G4:1.5 F#4:.5 G4:1 B4:1 B4:1 A4:1 D5:1 A4:1 A4:1.5 F#4:.5 F#4:1 E4:1 D4:2', 'G G D7 G G G D A7D'),
 ('noel', 110, 3, 1, 'soft', 'E4:.5 D4:.5 C4:1.5 D4:.5 E4:.5 F4:.5 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:1 A4:1 B4:1 C5:1 G4:1 F4:1 E4:2', 'C C F C F C G7 C'),
 ('marsellesa', 120, 4, 1, 'brass', 'D4:.75 D4:.25 D4:1 G4:1 G4:1 A4:1 A4:1 D5:1.5 B4:.5 G4:.75 G4:.25 B4:.75 G4:.25 E4:1 C5:2 A4:.75 F#4:.25 G4:3', 'G G D7 G C D7 G'),
 ('estrelleta', 110, 4, 0, 'piano', 'C4:1 C4:1 G4:1 G4:1 A4:1 A4:1 G4:2 F4:1 F4:1 E4:1 E4:1 D4:1 D4:1 C4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2 G4:1 G4:1 F4:1 F4:1 E4:1 E4:1 D4:2', 'C F C G7C F C G7 C C G7 C G7'),
 ('sants', 140, 4, 1, 'party', 'C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:5 C4:1 E4:1 F4:1 G4:2 E4:2 C4:2 E4:2 D4:5', 'C C C C C C G7'),
 ('oldmac', 140, 4, 0, 'party', 'G4:1 G4:1 G4:1 D4:1 E4:1 E4:1 D4:2 B4:1 B4:1 A4:1 A4:1 G4:3 D4:1 G4:1 G4:1 G4:1 D4:1 E4:1 E4:1 D4:2 B4:1 B4:1 A4:1 A4:1 G4:4', 'G C G D7G G C G D7G'),
 ('london', 130, 4, 0, 'party', 'G4:1.5 A4:.5 G4:1 F4:1 E4:1 F4:1 G4:2 D4:1 E4:1 F4:2 E4:1 F4:1 G4:2 G4:1.5 A4:.5 G4:1 F4:1 E4:1 F4:1 G4:2 D4:2 G4:2 E4:1 C4:3', 'C G7 G7 C C G7 C'),
 ('mary', 130, 4, 0, 'piano', 'E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:2 D4:1 D4:1 D4:2 E4:1 G4:1 G4:2 E4:1 D4:1 C4:1 D4:1 E4:1 E4:1 E4:1 E4:1 D4:1 D4:1 E4:1 D4:1 C4:4', 'C C G7 C C C G7 C'),
 ('rema', 110, 3, 0, 'soft', 'C4:1.5 C4:1.5 C4:1 D4:.5 E4:1.5 E4:1 D4:.5 E4:1 F4:.5 G4:3 C5:.5 C5:.5 C5:.5 G4:.5 G4:.5 G4:.5 E4:.5 E4:.5 E4:.5 C4:.5 C4:.5 C4:.5 G4:1 F4:.5 E4:1 D4:.5 C4:3', 'C C C C C C G7C C'),
 ('yankee', 150, 4, 0, 'brass', 'C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 D4:2 C4:1 C4:1 D4:1 E4:1 C4:2 B3:2 C4:1 C4:1 D4:1 E4:1 F4:1 E4:1 D4:1 C4:1 B3:1 G3:1 A3:1 B3:1 C4:2 C4:2', 'C C G7 G7 C F G7 C'),
 ('susanna', 140, 4, 0, 'party', 'C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 C4:1 D4:3 C4:.5 D4:.5 E4:1 G4:1 G4:1.5 A4:.5 G4:1 E4:1 C4:1.5 D4:.5 E4:1 E4:1 D4:1 D4:1 C4:4', 'C C G7 G7 C C G7 C'),
 ('danubi', 150, 3, 0, 'soft', 'D4:1 D4:1 F#4:1 A4:1 A4:2 A5:1 A5:2 F#5:1 F#5:2 D4:1 D4:1 F#4:1 A4:1 A4:2 A5:1 A5:2 G5:1 G5:2 C#4:1 C#4:1 E4:1 B4:1 B4:2 B5:1 B5:2 G5:1 G5:2', 'D D D D D A7 A7 A7 A7 A7'),
 ('serenata', 130, 4, 0, 'brass', 'G4:1 D4:.5 G4:1 D4:.5 G4:.5 D4:.5 G4:.5 B4:.5 D5:3 C5:1 A4:.5 C5:1 A4:.5 C5:.5 A4:.5 F#4:.5 A4:.5 D4:3 G4:1 G4:1 B4:.75 A4:.25 G4:.75 G4:.25 G4:.75 F#4:.25 F#4:2', 'G G D7 D7 G D7'),
 ('cova', 130, 4, 0, 'piano', 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 D5:.5 F#5:1 F5:.5 C#5:.5 F5:1 E5:.5 C5:.5 E5:1', 'Bm Bm Bm Bm Bm Bm'),
 ('turca', 150, 2, 0, 'piano', 'B4:.25 A4:.25 G#4:.25 A4:.25 C5:1 D5:.25 C5:.25 B4:.25 C5:.25 E5:1 F5:.25 E5:.25 D#5:.25 E5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 C6:1 A5:.5 C6:.5 B5:.5 A5:.5 G5:.5 A5:.5 B5:.5 A5:.5 G5:.5 A5:.5 B5:.5 A5:.5 G5:.5 F#5:.5 E5:1', 'Am Am Am Am Am Am Em E Am'),
 ('entertainer', 110, 4, 0, 'piano', 'D4:.5 D#4:.5 E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 C5:.5 D5:.5 D#5:.5 E5:.5 C5:.5 D5:.5 E5:1 B4:.5 D5:1 C5:3 D4:.5 D#4:.5 E4:.5 C5:1 E4:.5 C5:1 E4:.5 C5:2.5 A4:.5 G4:.5 F#4:.5 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 A4:.5 D5:3', 'C C C G7 C C C7 F'),
 ('clementine', 120, 3, 1, 'soft', 'F4:.75 F4:.25 F4:1 C4:1 A4:.75 A4:.25 A4:1 F4:1 F4:.75 A4:.25 C5:1.5 C5:.5 Bb4:1 A4:1 G4:2 G4:.75 A4:.25 Bb4:1 Bb4:1 A4:.75 G4:.25 A4:1 F4:1 F4:.75 A4:.25 G4:1.5 C4:.5 E4:1 G4:1 F4:3', 'F F F C7 C7 F F C7 F'),
 ('canon', 70, 4, 0, 'soft', 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5:1 C#5:1 B4:1 A4:1 G4:1 F#4:1 G4:1 E4:1 D4:.5 F#4:.5 A4:.5 G4:.5 F#4:.5 D4:.5 F#4:.5 E4:.5 D4:.5 B3:.5 D4:.5 A4:.5 G4:.5 B4:.5 A4:.5 G4:.5', 'DA BmF#m GD GA DA BmF#m GD GA'),
 ('primavera', 100, 4, 1, 'piano', 'E4:1 G#4:1 G#4:1 G#4:1 F#4:.5 E4:.5 B4:3 B4:.5 A4:.5 G#4:1 G#4:1 G#4:1 F#4:.5 E4:.5 B4:3 B4:.5 A4:.5 G#4:1 A4:.5 B4:.5 A4:1 G#4:1 F#4:3', 'E E E E E B7 E'),
 ('cancan', 150, 4, 0, 'party', 'D4:1 D4:.5 E4:.5 G4:.5 F#4:.5 E4:.5 A4:1 A4:.5 A4:.5 B4:.5 F#4:.5 G4:.5 E4:1 E4:.5 E4:.5 G4:.5 F#4:.5 E4:.5 D4:.5 D5:.5 C#5:.5 B4:.5 A4:.5 G4:.5 F#4:.5 E4:.5 D4:2 D4:1 D4:.5 E4:.5 G4:.5 F#4:.5 E4:.5 A4:1 A4:.5 A4:.5 B4:.5 F#4:.5 G4:.5 E4:1 E4:.5 E4:.5 G4:.5 F#4:.5 E4:.5 D4:.5 A4:.5 E4:.5 F#4:.5 D4:2', 'D A7 A7 D D A7 A7 D'),
 ('toccata', 60, 4, 0, 'brass', 'A5:.25 G5:.25 A5:2.5 G5:.25 F5:.25 E5:.25 D5:.25 C#5:1 D5:2 R:1 A4:.25 G4:.25 A4:2.5 E4:.5 F4:.5 C#4:.5 D4:3', 'Dm Dm A7 Dm Dm A7Dm'),
 ('quinta', 108, 4, 0, 'brass', 'G4:.5 G4:.5 G4:.5 Eb4:3 R:.5 F4:.5 F4:.5 F4:.5 D4:3 R:.5 G4:.5 G4:.5 G4:.5 Eb4:.5 Ab4:.5 Ab4:.5 Ab4:.5 G4:.5 Eb5:.5 Eb5:.5 Eb5:.5 C5:3', 'Cm Cm G7 G7 Cm Ab Cm Cm'),
 ('aleluya', 90, 4, 0, 'brass', 'D5:1 A4:.75 B4:.25 A4:1 R:1 D5:1 A4:.75 B4:.25 A4:1 R:1 D5:.5 A4:.5 B4:.5 A4:.5 D5:.5 A4:.5 B4:.5 A4:.5 D5:.5 E5:.5 F#5:1 E5:1 D5:2', 'D D D A7 D'),
 ('tetris', 140, 4, 0, 'party', 'E5:1 B4:.5 C5:.5 D5:1 C5:.5 B4:.5 A4:1 A4:.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2 D5:1.5 F5:.5 A5:1 G5:.5 F5:.5 E5:1.5 C5:.5 E5:1 D5:.5 C5:.5 B4:1 B4:.5 C5:.5 D5:1 E5:1 C5:1 A4:1 A4:2', 'Am E Am E Dm C E Am'),
 ('bellaciao', 120, 4, 0, 'party', 'E4:.5 A4:.5 B4:.5 C5:.5 A4:2 E4:.5 A4:.5 B4:.5 C5:.5 A4:2 E4:.5 A4:.5 B4:.5 C5:1 B4:.5 A4:.5 C5:1 B4:.5 A4:.5 E5:1 E5:.5 E5:.5 E5:.5 D5:.5 E5:.5 F5:.5 F5:2 F5:.5 E5:.5 D5:.5 F5:.5 E5:2 E5:.5 D5:.5 C5:.5 B4:1 E5:1 C5:1 B4:1 A4:2', 'Am Am Am Am E7 Dm Am E7 Am'),
 ('cisnes', 80, 4, 0, 'soft', 'F#5:3 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:1.5 D5:.5 F#5:1.5 D5:.5 F#5:1.5 B4:.5 D5:.5 B4:.5 G4:.5 D5:.5 B4:3', 'Bm Bm Bm G Bm'),
 ('auld', 90, 4, 1, 'soft', 'C4:1 F4:1.5 F4:.5 F4:1 A4:1 G4:1.5 F4:.5 G4:1 A4:.5 G4:.5 F4:1.5 F4:.5 A4:1 C5:1 D5:3 D5:1 C5:1.5 A4:.5 A4:1 F4:1 G4:1.5 F4:.5 G4:1 A4:.5 G4:.5 F4:1.5 D4:.5 D4:1 C4:1 F4:3', 'F C7 F Bb F C7 Bb F'),
 ('amazing', 80, 3, 1, 'soft', 'C4:1 F4:2 A4:.5 F4:.5 A4:2 G4:1 F4:2 D4:1 C4:2 C4:1 F4:2 A4:.5 F4:.5 A4:2 G4:.5 A4:.5 C5:3', 'F F Bb F F F C'),
 ('greensleeves', 120, 3, 1, 'piano', 'A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1 D5:2 B4:1 G4:1.5 A4:.5 B4:1 C5:2 A4:1 A4:1.5 G#4:.5 A4:1 B4:2 G#4:1 E4:2 A4:1 C5:2 D5:1 E5:1.5 F5:.5 E5:1 D5:2 B4:1 G4:1.5 A4:.5 B4:1 C5:1.5 B4:.5 A4:1 G#4:1.5 F#4:.5 G#4:1 A4:3', 'Am C G Em Am F E E Am C G Em Am E Am'),
 ('arana', 100, 3, .5, 'piano', 'G4:.5 C5:1 C5:.5 C5:1 D5:.5 E5:1.5 E5:1 E5:.5 D5:1 C5:.5 D5:1 E5:.5 C5:3 E5:1.5 E5:1 F5:.5 G5:1.5 G5:1.5 F5:1 E5:.5 F5:1 G5:.5 E5:3', 'C C G7 C C F G7 C'),
 ('feliz', 120, 4, 1, 'party', 'G4:.5 G4:.5 C5:1 C5:1 C5:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:.5 D5:2 G4:.5 G4:.5 D5:1 D5:1 D5:.5 D5:.5 D5:.5 D5:.5 C5:.5 D5:.5 E5:2 G4:.5 G4:.5 C5:1 C5:1 C5:.5 C5:.5 C5:.5 C5:.5 B4:.5 C5:.5 D5:2', 'C C G7 G7 G7 C C G7'),
 ('donna', 140, 3, 0, 'brass', 'A4:.5 A4:.5 A4:.5 C5:.75 B4:.25 G4:1.5 G4:.5 G4:.5 G4:.5 B4:.75 A4:.25 F#4:1.5 A4:.5 A4:.5 A4:.5 C5:.75 B4:.25 G4:1.5 G4:.5 G4:.5 G4:.5 B4:.75 A4:.25 F#4:1.5', 'D7 G D7 G D7 G D7 G'),
 ('kumbaya', 100, 4, 0, 'soft', 'C4:1 E4:1 G4:2 G4:2 A4:1 A4:1 G4:4 C4:1 E4:1 G4:2 G4:2 F4:1 E4:1 D4:4 C4:1 E4:1 G4:2 G4:2 A4:1 A4:1 G4:2 F4:2 E4:1 C4:1 D4:2 C4:4', 'C F C C C Dm G G C F C F C'),
 ('adeste', 100, 4, 1, 'brass', 'G4:1 G4:2 D4:1 G4:1 A4:2 D4:2 B4:1 A4:1 B4:1 C5:1 B4:2 A4:1 G4:1 G4:2 F#4:1 E4:1 F#4:1 G4:1 A4:1 B4:1 F#4:2 E4:1.5 D4:.5 D4:4', 'G G D G D7 G D7 D G'),
 ('godrest', 120, 4, 0, 'soft', 'E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 B4:1 C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 B4:2', 'Em Em Em B7 Em Em Em B7 G C Em D Em'),
 ('venceslau', 120, 4, 0, 'xmas', 'G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 G4:1 G4:1 G4:1 A4:1 G4:1 G4:1 D4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2 D5:1 C5:1 B4:1 A4:1 B4:1 A4:1 G4:2 E4:1 D4:1 E4:1 F#4:1 G4:2 G4:2', 'G G C G G G C G G D Em D'),
 ('pessebre', 100, 3, 1, 'soft', 'C4:1 F4:1 F4:1 G4:.5 A4:.5 F4:1 F4:1 A4:.5 Bb4:.5 C5:1 C5:1 D5:1 Bb4:2 G4:.5 A4:.5 Bb4:1 Bb4:1 C5:1 A4:1 A4:1 F4:.5 A4:.5 G4:1 D4:1 F4:1 E4:2', 'F F F Bb Bb F F C7 C7'),
]

def mix(a, b):
    n = max(len(a), len(b)); out = np.zeros(n); out[:len(a)] += a; out[:len(b)] += b; return out

def lead(style, f, dur):
    if style == 'brass': return brass(f, dur) * 0.6
    if style == 'soft': return celesta(f, max(dur, 1.2)) * 0.9
    if style == 'piano': return pluck(f, max(dur, 1.0), 0.45) * 1.1
    if style == 'party': return mix(pluck(f, max(dur, .6), 0.6) * 0.9, brass(f, dur) * 0.15)
    return mix(celesta(f, max(dur, .9)) * 0.8, pluck(f, dur, .4) * 0.3)

def render(sid, bpm, bpb, pick, style, mel, chords):
    b = 60 / bpm
    notes = [(n.split(':')[0], float(n.split(':')[1])) for n in mel.split()]
    total = sum(d for _, d in notes)
    secs = min(total * b + 1.0, 22); tr = Track(secs + 1)
    t = 0.0
    for n, d in notes:
        if t * b >= secs: break
        if n != 'R': tr.add(t * b, lead(style, hz(m(n)), d * b), 0.5)
        t += d
    bars = chords.split()
    for i, cs in enumerate(bars):
        parts = [cs] if not any(c in cs[1:] for c in 'CDEFGAB') or len(cs) < 3 else None
        # acords com 'C7F' = dos acords en un compàs
        seq = []; j = 0
        while j < len(cs):
            k = j + 1
            while k < len(cs) and cs[k] not in 'CDEFGAB': k += 1
            seq.append(cs[j:k]); j = k
        t0 = (pick + i * bpb) * b
        if t0 >= secs: break
        sub = bpb / len(seq)
        for k, sym in enumerate(seq):
            ns = chord(sym); ts = t0 + k * sub * b
            tr.add(ts, pad([hz(x + 12) for x in ns], sub * b + 0.1, 1200), 0.16 if style != 'brass' else 0.2)
            for beat in range(int(sub)):
                tb = ts + beat * b
                tr.add(tb, bass(hz(ns[0] - (0 if beat % 2 == 0 else -7)), b * 0.9), 0.28)
                if style in ('party', 'xmas', 'brass'):
                    if beat % 2 == 0: tr.add(tb, kick(0.3), 0.3 if style != 'xmas' else 0.18)
                    else: tr.add(tb, noise_hit(0.08, 50), 0.08)
                if style == 'xmas':
                    tr.add(tb, noise_hit(0.05, 70), 0.05); tr.add(tb + b / 2, noise_hit(0.05, 70), 0.04)
    finish(tr, secs, sid, loop=False, rev=0.22, revsecs=1.2)

if __name__ == '__main__':
    only = sys.argv[1:]
    for s in SONGS:
        if not only or s[0] in only: render(*s)
