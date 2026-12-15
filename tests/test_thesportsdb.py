import io
import unittest
from unittest.mock import patch
from scripts import thesportsdb as db
from PIL import Image


class Portraits(unittest.TestCase):
    def test_select(self):
        row = dict(strSport="Soccer", strTeam="Paris Saint-Germain", strPlayer="Éric Test")
        def select(*rows):
            return db.select({"player": list(rows)}, "Eric Test", "Paris Saint Germain")
        self.assertEqual(select(row), row)
        self.assertEqual(select(dict(row, strTeam='PSG'))['strTeam'], 'PSG')
        self.assertIsNone(select(row, row))
        self.assertIsNone(select(dict(row, strTeam="Other")))
        self.assertIsNone(select(dict(row, strSport="Rugby")))
        self.assertIsNone(select())

    def test_search(self):
        with patch.object(db, "download", return_value=b'{"player":null}') as get:
            self.assertIsNone(db.check("One & Two", "Test")[1])
            get.assert_called_once_with(db.SEARCH + "p=One+%26+Two", 2_000_000)
        self.assertFalse(db.CUTOUT.fullmatch("https://evil.com/images/media/player/cutout/a.png"))
        self.assertTrue(db.CUTOUT.fullmatch("https://r2.thesportsdb.com/images/media/player/cutout/a.png"))

    def test_decode(self):
        image = Image.new("RGBA", (256, 256), "navy")
        def encode():
            buf = io.BytesIO()
            image.save(buf, "PNG")
            return buf.getvalue()
        with self.assertRaises(ValueError):
            db.decode(encode())
        image.paste((0, 0, 0, 0), (0, 0, 256, 40))
        photo = db.decode(encode())
        self.assertEqual(photo.size, (512, 512))
        self.assertEqual(photo.getpixel((0, 0))[3], 0)
        self.assertEqual(photo.getpixel((256, 511))[3], 255)
