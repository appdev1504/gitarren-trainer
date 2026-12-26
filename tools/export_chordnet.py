"""Gewichte des Akkord-Netzes BTC (Park u. a., ISMIR 2019, MIT-Lizenz, github.com/jayg996/BTC-ISMIR19) für die App packen.
   python3 -I tools/export_chordnet.py <btc_model_large_voca.pt> model/btc.bin
   Liest die PyTorch-Datei ohne PyTorch und lässt beim Entpacken nur Zahlenfelder zu. Gewichte werden je Zeile auf 8 Bit
   gerundet (rund 3 MB statt 12). Aufbau der Datei: 'GPN1', Länge des Kopfs, Kopf (JSON: Name, Form, Art, Ort), Daten."""
import sys, json, pickle, struct, collections
import numpy as np

DT = {'FloatStorage': np.float32, 'DoubleStorage': np.float64, 'LongStorage': np.int64}


class Safe(pickle.Unpickler):
    def __init__(self, f, st):
        super().__init__(f); self.st = st

    def find_class(self, m, n):
        if (m, n) == ('collections', 'OrderedDict'): return collections.OrderedDict
        if m == 'torch._utils' and n in ('_rebuild_tensor', '_rebuild_tensor_v2'): return lambda key, off, size, stride, *a: (key, off, size, stride)
        if m == 'torch' and n in DT: return n
        if m in ('numpy.core.multiarray', 'numpy._core.multiarray') and n in ('_reconstruct', 'scalar'):
            import numpy._core.multiarray as M
            return getattr(M, n)
        if m == 'numpy' and n in ('ndarray', 'dtype'): return getattr(np, n)
        if (m, n) == ('_codecs', 'encode'):
            import _codecs
            return _codecs.encode
        raise pickle.UnpicklingError(f'nicht erlaubt: {m}.{n}')

    def persistent_load(self, pid):
        _, typ, key, _, num = pid[:5]
        self.st.setdefault(key, (typ, num))
        return key


def load(path):
    f, st = open(path, 'rb'), {}
    assert Safe(f, st).load() == 0x1950a86a20f9469cfc6c
    Safe(f, st).load(); Safe(f, st).load()
    obj, keys, data = Safe(f, st).load(), Safe(f, st).load(), {}
    for k in keys:
        n, dt = struct.unpack('<q', f.read(8))[0], np.dtype(DT[st[k][0]])
        data[k] = np.frombuffer(f.read(n * dt.itemsize), dt)

    def ten(x):
        key, off, size, stride = x
        a = data[key][off:]
        return np.lib.stride_tricks.as_strided(a, size, [q * a.itemsize for q in stride]).astype(np.float32) if size else a[:1].astype(np.float32)
    num = lambda v: float(np.asarray(v).reshape(-1)[0])
    return {k: ten(v) for k, v in obj['model'].items()}, num(obj['mean']), num(obj['std'])


def main(src, dst):
    W, mean, std = load(src)
    head, blob = [], bytearray()

    def add(name, a, kind):
        while len(blob) % 4: blob.append(0)
        e = {'n': name, 's': list(a.shape), 'k': kind, 'o': len(blob)}
        if kind == 'q':
            m = a.reshape(a.shape[0], -1); sc = np.abs(m).max(1) / 127; sc[sc == 0] = 1
            blob.extend(sc.astype('<f4').tobytes()); blob.extend(np.round(m / sc[:, None]).astype(np.int8).tobytes())
        else:
            blob.extend(a.astype('<f4').tobytes())
        head.append(e)
    short = lambda n: n.replace('self_attn_layers.self_attn_layers.', 'L').replace('self_attn_layers.', '').replace('.attn_block.', '.f.').replace('.backward_attn_block.', '.b.').replace('multi_head_attention.', '').replace('positionwise_convolution.layers.', 'c').replace('_linear.weight', '').replace('.conv.', '.')
    for n, a in W.items():
        if 'lstm' in n: continue                      # im Netz angelegt, aber nicht benutzt
        add(short(n), a, 'q' if a.ndim >= 2 else 'f')
    H = json.dumps({'mean': mean, 'std': std, 't': head}, separators=(',', ':')).encode()
    H += b' ' * (-len(H) % 4)
    open(dst, 'wb').write(b'GPN1' + struct.pack('<I', len(H)) + H + bytes(blob))
    print(len(head), 'Felder,', sum(int(np.prod(x['s'])) for x in head), 'Zahlen,', 8 + len(H) + len(blob), 'Bytes', 'mean', mean, 'std', std)
    print([x['n'] for x in head[:24]], head[-2:])


if __name__ == '__main__':
    main(*sys.argv[1:3])
