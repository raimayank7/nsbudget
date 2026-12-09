"""A one-scan code with the computer's addresses taken out, as if a firewall stopped the phone reaching in."""


def no_addresses(code):
    """The one-scan code without the computer's addresses, as if a firewall stopped the phone reaching in."""
    import base64
    body = base64.urlsafe_b64decode(code[5:] + '=' * (-len(code[5:]) % 4))[:-2]
    i = 1
    i += 1 + body[i]
    i += 1 + body[i]
    i += 8
    body = body[:i] + bytes([0])
    c = 0xffff
    for x in body:
        c ^= x << 8
        for _ in range(8):
            c = ((c << 1) ^ 0x1021) & 0xffff if c & 0x8000 else (c << 1) & 0xffff
    return 'NSB1.' + base64.urlsafe_b64encode(body + bytes([c >> 8, c & 255])).decode().rstrip('=')
