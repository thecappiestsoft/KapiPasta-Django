import secrets
import string

ALNUM = string.ascii_letters + string.digits


import random as _random

# KAPI_DETERMINISTIC=1 (tools/build.js): powtarzalne „losowe” wartości, żeby wygenerowany kurs był zawsze taki sam
RNG = [None]


def seed(n=2026):
    RNG[0] = _random.Random(n)


def get_random_string(length=12, allowed_chars=ALNUM):
    if RNG[0] is not None:
        return ''.join(RNG[0].choice(allowed_chars) for _ in range(length))
    return ''.join(secrets.choice(allowed_chars) for _ in range(length))


def constant_time_compare(a, b):
    return secrets.compare_digest(str(a).encode(), str(b).encode())
