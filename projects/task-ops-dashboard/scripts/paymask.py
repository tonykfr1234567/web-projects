"""付款資料遮蔽（2026-11-15 負責人 新政策）：只遮信用卡號、CVV/CVC 安全碼與其他付款憑證。
帳號密碼、console 帳密、GitLab/GitHub 帳密一律不遮（知識庫放私人 GitHub repo）。"""
import re
MARK='[付款資料已遮蔽]'
_IIN=re.compile(r'^(4\d|5[1-5]|2[2-7]|3[47]|6011|65|35|62)')
CARD=re.compile(r'(?<![\w.-])((?:\d[ -]?){12,18}\d)(?![\w.-])')
CARD_KW=re.compile(r'(?i)(credit card|card no|card number|信用卡|卡號|卡号|visa|master ?card|amex|jcb|unionpay|銀聯|付款|刷卡|payment)')
CVV=re.compile(r'(?i)((?<![A-Za-z])(?:cvv2?|cvc2?|cid|card security code|卡片安全碼|安全碼|檢查碼|末三碼|末3碼|背面三碼)(?![A-Za-z])\s*(?:[:：=]|是|為)?\s*)(\d{3,4})(?![\w-])')
PAYCRED=re.compile(r'(?i)((?<![A-Za-z])(?:iban|swift|銀行帳號|匯款帳號|bank account(?: no| number)?|routing number|paypal password|付款密碼|支付密碼)(?![A-Za-z])\s*[:：=]?\s*)([A-Z0-9][A-Z0-9 -]{5,40}[A-Z0-9])')
def luhn(d):
    s=0
    for i,c in enumerate(reversed(d)):
        n=int(c)
        if i%2: n=n*2-9 if n>4 else n*2
        s+=n
    return s%10==0
def card_hits(t):
    out=[]
    for m in CARD.finditer(t):
        raw=m.group(1); d=re.sub(r'\D','',raw)
        if not(13<=len(d)<=19 and luhn(d) and _IIN.match(d)): continue
        grouped=bool(re.fullmatch(r'\d{4}([ -])\d{4}\1\d{4}\1\d{1,7}',raw))
        ctx=t[max(0,m.start()-60):m.end()+20]
        if grouped or CARD_KW.search(ctx): out.append(m.span(1))
    return out
def mask(t):
    if not t: return t
    for a,b in reversed(card_hits(t)): t=t[:a]+MARK+t[b:]
    t=CVV.sub(lambda m:m.group(1)+MARK,t)
    t=PAYCRED.sub(lambda m:m.group(1)+MARK,t)
    return t
def findings(t):
    return len(card_hits(t))+len(CVV.findall(t))+len(PAYCRED.findall(t))
