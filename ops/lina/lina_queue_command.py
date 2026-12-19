"""Turn an explicit command from the owner into a scoped Karta queue request."""
from datetime import date, datetime, timedelta, timezone
import json
import os
import re
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

ORIGIN = 'https://kartakontenta.ru'
def _load_secret():
    directory = os.environ.get('CREDENTIALS_DIRECTORY')
    if directory:
        try:
            with open(os.path.join(directory, 'lina-publish'), encoding='ascii') as stream:
                return stream.read().strip()
        except OSError:
            return ''
    return ''


_SECRET = _load_secret()
LOCAL_TZ = timezone(timedelta(hours=2))
START = re.compile(
    r'^(?:(?:лина|@polishaadmin1bot|пожалуйста)[,!\s]+)*'
    r'(?:опубликуй|выложи|запланируй|поставь на публикацию|поставь на автопостинг)\b', re.I)
THREAD = re.compile(r'\b(?:threads|тр[еэ]д[сз]?)\b', re.I)
LINK = re.compile(r'https://kartakontenta\.ru/content\?material=([1-9]\d{0,15})(?![\w&])')
WHEN = r'(?:сегодня|завтра|послезавтра|\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}(?:\.\d{4})?)'
SCHEDULE = re.compile(
    r'(?:(?:этот\s+)?(?:threads|тр[еэ]д[сз]?)\s+)?'
    rf'(?:({WHEN})\s+)?(?:в|на)\s+(\d{{1,2}})(?:[:.;](\d{{2}}))?'
    rf'(?:\s+({WHEN}))?\s*[:.!]?', re.I)
STATUSES = {'ready': 'В очереди', 'sending': 'Отправляется', 'published': 'Уже опубликовано',
            'blocked': 'Отклонено', 'uncertain': 'Требует проверки', 'changed': 'Расписание изменилось',
            'missed': 'Время прошло', 'stale': 'Изменено после утверждения', 'cancelled': 'Отменено'}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def parse_date(value, today):
    relative = {'сегодня': 0, 'завтра': 1, 'послезавтра': 2}
    if value.lower() in relative:
        return today + timedelta(days=relative[value.lower()])
    if '-' in value:
        return date.fromisoformat(value)
    day, month, *year = value.split('.')
    return date(int(year[0]) if year else today.year, int(month), int(day))


def command(event, owner):
    raw = getattr(event, 'raw_message', None)
    sender = getattr(raw, 'from_user', None)
    source = event.source
    owner = str(owner)
    if getattr(source.platform, 'value', None) != 'telegram' or getattr(event, 'internal', False):
        return None
    if str(source.user_id) != owner or str(getattr(sender, 'id', '')) != owner or getattr(sender, 'is_bot', True):
        return None
    dm = source.chat_type == 'dm' and str(source.chat_id) == owner
    group = (str(source.chat_id) == '-1002422791606' and str(source.thread_id) == '27995'
             and source.chat_type in ('group', 'supergroup'))
    if not (dm or group) or getattr(raw, 'forward_origin', None) or getattr(raw, 'edit_date', None):
        return None
    text = (getattr(raw, 'text', None) or '').strip()
    line, _, pasted = text.partition('\n')
    start = START.match(line)
    if not start or (not group and not THREAD.search(line)):
        return None
    instruction = line[start.end():].strip()
    pasted = pasted.strip()
    ids = LINK.findall(instruction)
    if LINK.fullmatch(pasted):
        ids.append(LINK.fullmatch(pasted)[1])
        pasted = ''
    if len(ids) > 1 or (ids and pasted):
        return 'Пришли один текст или одну ссылку на карточку. Публикация не запланирована.'
    match = SCHEDULE.fullmatch(' '.join(LINK.sub(' ', instruction).split()))
    if not match or (match[1] and match[4]):
        return 'В очередь ничего не добавлено. Напиши «Запланируй тредс завтра на 16:00» и ниже добавь текст.'
    stamp = getattr(raw, 'date', None)
    message_id = str(getattr(raw, 'message_id', '') or '')
    if not stamp or not message_id.isdecimal():
        return 'Не удалось подтвердить исходное сообщение.'
    try:
        today = stamp.astimezone(LOCAL_TZ).date()
        day = parse_date(match[1] or match[4] or 'сегодня', today)
        scheduled = datetime(day.year, day.month, day.day, int(match[2]), int(match[3] or 0), tzinfo=LOCAL_TZ)
    except ValueError:
        return 'Проверь дату и время по Калининграду.'
    if scheduled <= stamp:
        return 'Это время уже прошло. Укажи будущие дату и время по Калининграду.'
    parent = getattr(raw, 'reply_to_message', None)
    if not ids and not pasted and parent and not getattr(parent, 'forward_origin', None):
        quote = (getattr(parent, 'text', None) or '').strip()
        own = str(getattr(getattr(parent, 'from_user', None), 'id', '')) == owner
        if own or getattr(event, 'reply_to_is_own_message', False):
            ids = LINK.findall(quote)
            if own and not ids and not START.match(quote):
                pasted = quote
    if len(ids) == 1:
        target = {'id': int(ids[0])}
    elif pasted and not ids:
        target = {'text': pasted, 'create': True}
    else:
        return 'Пришли текст треда под командой или ссылку на одну карточку в Карте.'
    key = f'{source.chat_id}:{source.thread_id or 0}:{message_id}'
    return {'key': key, 'platform': 'threads', 'mode': 'normal',
            'scheduledAt': scheduled.isoformat(), 'target': target}


def submit(payload, secret):
    if not secret:
        return 'Пост не поставлен в очередь: связка с Картой ещё не включена.'
    request = Request(ORIGIN + '/api/internal/threads/lina-publish',
                      data=json.dumps(payload, ensure_ascii=False).encode(),
                      headers={'Authorization': 'Bearer ' + secret, 'Content-Type': 'application/json'})
    try:
        with build_opener(NoRedirect).open(request, timeout=10) as reply:
            result = json.load(reply)
    except HTTPError as error:
        if 400 <= error.code < 500 or error.code == 503:
            try:
                detail = json.load(error).get('message')
                if isinstance(detail, str):
                    return detail[:500]
            except (AttributeError, ValueError, OSError):
                pass
        return 'Карта не подтвердила постановку в очередь. Проверь календарь перед повторной командой.'
    except (URLError, OSError, ValueError):
        return 'Карта не подтвердила постановку в очередь. Проверь календарь перед повторной командой.'
    if not isinstance(result, dict):
        return 'Карта вернула неожиданный ответ. Проверь календарь перед повторной командой.'
    state, material = result.get('status'), result.get('materialId')
    if state not in STATUSES or not isinstance(material, int) or result.get('platform') != payload['platform']:
        return 'Карта не подтвердила постановку в очередь. Проверь календарь перед повторной командой.'
    when = datetime.fromisoformat(payload['scheduledAt']).strftime('%d.%m в %H:%M')
    return (f"{STATUSES[state]} · Threads · {when} по Калининграду.\n"
            f"{ORIGIN}/content?material={material}")


async def handle(event, owner):
    import asyncio
    payload = command(event, owner)
    if not isinstance(payload, dict):
        return payload
    return await asyncio.to_thread(submit, payload, _SECRET)
