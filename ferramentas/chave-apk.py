#!/usr/bin/env python3
"""
Chave de assinatura ESTÁVEL do APK (sempre a mesma), sem precisar guardar arquivo de chave.

A chave é calculada a partir de um "segredo" (o Secret PET_APK_SEGREDO do GitHub). Mesmo segredo = mesma chave =
o Android aceita instalar a versão nova POR CIMA da antiga, sem desinstalar e sem perder nada.

Uso: python3 chave-apk.py SEGREDO SAIDA.p12   → imprime: senha e alias (para o Gradle) e a impressão digital do certificado.
"""
import sys, hmac, hashlib, datetime

from cryptography import x509
from cryptography.x509.oid import NameOID
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12


class Gerador:
    """Gerador determinístico (HMAC-SHA256 em contador): o mesmo segredo dá sempre os mesmos números."""
    def __init__(self, segredo, rotulo):
        self.k = hashlib.sha256(('pet-apk:' + segredo).encode()).digest()
        self.rotulo = rotulo.encode(); self.n = 0
    def bytes(self, tam):
        out = b''
        while len(out) < tam:
            out += hmac.new(self.k, self.rotulo + self.n.to_bytes(8, 'big'), hashlib.sha256).digest(); self.n += 1
        return out[:tam]


PEQUENOS = [p for p in range(3, 2000, 2) if all(p % d for d in range(3, int(p ** 0.5) + 1, 2))]
BASES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131,
         137, 139, 149, 151, 157, 163, 167, 173, 179, 181, 191, 193, 197, 199]


def primo_provavel(n):
    if n < 2: return False
    for p in PEQUENOS:
        if n % p == 0: return n == p
    d, s = n - 1, 0
    while d % 2 == 0: d //= 2; s += 1
    for a in BASES:
        x = pow(a, d, n)
        if x in (1, n - 1): continue
        for _ in range(s - 1):
            x = pow(x, 2, n)
            if x == n - 1: break
        else:
            return False
    return True


def gerar_primo(g, bits, e):
    while True:
        c = int.from_bytes(g.bytes(bits // 8), 'big') | (1 << (bits - 1)) | (1 << (bits - 2)) | 1
        if primo_provavel(c) and (c - 1) % e != 0: return c


def main():
    if len(sys.argv) != 3: print(__doc__); sys.exit(2)
    segredo, saida = sys.argv[1], sys.argv[2]
    if len(segredo) < 12: print('O segredo precisa ter pelo menos 12 letras.'); sys.exit(2)
    e = 65537
    p = gerar_primo(Gerador(segredo, 'p'), 1024, e)
    q = gerar_primo(Gerador(segredo, 'q'), 1024, e)
    if p == q: print('falha: primos iguais'); sys.exit(1)
    if p < q: p, q = q, p
    phi = (p - 1) * (q - 1); d = pow(e, -1, phi)
    chave = rsa.RSAPrivateNumbers(p, q, d, d % (p - 1), d % (q - 1), pow(q, -1, p), rsa.RSAPublicNumbers(e, p * q)).private_key()
    nome = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, 'Pet Admin'), x509.NameAttribute(NameOID.ORGANIZATION_NAME, 'Pet Sitter'), x509.NameAttribute(NameOID.COUNTRY_NAME, 'BR')])
    serie = int.from_bytes(Gerador(segredo, 'serie').bytes(16), 'big') >> 1
    cert = (x509.CertificateBuilder().subject_name(nome).issuer_name(nome).public_key(chave.public_key()).serial_number(serie)
            .not_valid_before(datetime.datetime(2026, 1, 1, tzinfo=datetime.timezone.utc)).not_valid_after(datetime.datetime(2075, 12, 31, tzinfo=datetime.timezone.utc))
            .sign(chave, hashes.SHA256()))
    senha = hmac.new(hashlib.sha256(('pet-apk:' + segredo).encode()).digest(), b'senha-do-arquivo', hashlib.sha256).hexdigest()[:24]
    with open(saida, 'wb') as f:
        f.write(pkcs12.serialize_key_and_certificates(b'petadmin', chave, cert, None, serialization.BestAvailableEncryption(senha.encode())))
    digital = hashlib.sha256(cert.public_bytes(serialization.Encoding.DER)).hexdigest().upper()
    print(f'SENHA={senha}')
    print('ALIAS=petadmin')
    print(f'DIGITAL={":".join(digital[i:i + 2] for i in range(0, 64, 2))}')


if __name__ == '__main__':
    main()
