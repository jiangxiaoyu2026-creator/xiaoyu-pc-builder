import sqlite3
from tempfile import TemporaryDirectory
from pathlib import Path
from import_photos import HERE, ROOT, apply, read_json

def check():
    rows = read_json(HERE / 'catalog-images.json')
    assert len(set(p['id'] for p in rows)) == len(rows)
    assert all(p['urls'] and all(u.startswith('https://') for u in p['urls']) for p in rows)
    with TemporaryDirectory() as temp:
        base = Path(temp)
        uploads = base / 'uploads'
        staged = base / 'staged'
        db = base / 'test.db'
        uploads.mkdir()
        staged.mkdir()
        fixture = next((ROOT / 'public/live/p').glob('*.webp')).read_bytes()
        (uploads / 'user.webp').write_bytes(fixture)
        con = sqlite3.connect(db)
        con.execute('CREATE TABLE hardware(id TEXT PRIMARY KEY,category,brand,model,image,imageSource,status,price,specs)')
        for row in rows:
            con.execute('INSERT INTO hardware VALUES(?,?,?,?,?,?,?,?,?)',
                        (row['id'],row['category'],row['brand'],row['model'],None,'user','active',250,'{}'))
            (staged / (row['id']+'.webp')).write_bytes(fixture)
        cases = [('image','/uploads/user.webp'),('image','https://example.com/x.jpg'),('model','updated'),
                 ('status','hidden'),('price',0),('brand','different'),('category','different'),('image','/uploads/../x.png')]
        for row,(field,value) in zip(rows,cases):
            con.execute(f'UPDATE hardware SET {field}=? WHERE id=?',(value,row['id']))
        con.execute("UPDATE hardware SET image='/uploads/lost.png' WHERE id=?",(rows[-1]['id'],))
        con.commit()
        def snapshot():
            return list(con.execute("SELECT * FROM hardware ORDER BY id"))
        before = snapshot()
        def test(write=True,rollback=None):
            return apply(db,uploads,rows,staged,write,rollback)
        assert len(test(False))==len(rows)-len(cases)
        assert snapshot()==before and len(list(uploads.iterdir()))==1
        broken = staged / (rows[-1]['id'] + '.webp')
        broken.write_bytes(b'<html>invalid</html>')
        try:
            test()
        except ValueError:
            pass
        else:
            raise AssertionError('invalid bundle was accepted')
        assert snapshot()==before
        broken.write_bytes(fixture)
        changes = test()
        assert len(changes)==len(rows)-len(cases)
        assert not test()
        assert all(a[:4]+a[6:]==b[:4]+b[6:] for a,b in zip(before,snapshot()))
        journal = next((base/'photo-imports').glob('*.json'))
        assert len(test(True,journal))==len(changes)
        assert before==snapshot()
        test()
        con.execute("UPDATE hardware SET image='/uploads/new.webp' WHERE id=?",(rows[-1]['id'],))
        con.commit()
        assert len(test(True,journal))==len(changes)-1
        assert con.execute("SELECT image FROM hardware WHERE id=?",(rows[-1]['id'],)).fetchone()[0]=='/uploads/new.webp'
        con.close()
        print('OK: missing files, matching, dry-run, validation, idempotence, edit safety and rollback')

if __name__=='__main__':
    check()
