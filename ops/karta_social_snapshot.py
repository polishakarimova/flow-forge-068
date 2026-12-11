"""Collect authenticated Instagram and Threads metrics for the owner's Karta dashboard."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time, timedelta
from pathlib import Path
import sys
import json
from zoneinfo import ZoneInfo

sys.path.insert(0, '/usr/local/lib/polina-agent-maintenance/agent-maintainer')
from fixed_network import environment
from lina_social_metrics import graph, recent, recorded_instagram_stories
from maintainer import atomic

ZONE = ZoneInfo('Europe/Kaliningrad')
STATE = Path('/var/lib/polina-agent-maintenance/publication-reports/karta-social-insights.json')
IG_COMMON = {'views': 'views', 'reach': 'reach', 'comments': 'comments',
             'likes': 'likes', 'shares': 'shares', 'saved': 'saves'}
IG_EXTENDED = {
    'reel': {'ig_reels_avg_watch_time': 'avgWatchSeconds', 'reels_skip_rate': 'skipRate'},
    'carousel': {'follows': 'follows', 'profile_visits': 'profileVisits'},
    'post': {'follows': 'follows', 'profile_visits': 'profileVisits'},
    'story': {'follows': 'follows', 'profile_visits': 'profileVisits',
              'replies': 'comments', 'navigation': 'navigation', 'link_clicks': 'linkClicks'},
}
THREAD = {'views': 'views', 'likes': 'likes', 'replies': 'comments',
          'shares': 'shares', 'quotes': 'quotes', 'reposts': 'reposts'}


def numeric(row):
    value = row.get('values', [{}])[0].get('value')
    if type(value) in (int, float) and value >= 0:
        return value
    return None


def insights(fetch, media_id, fields):
    result = dict.fromkeys(fields.values())
    try:
        payload = fetch(media_id + '/insights', metric=','.join(fields))
    except (KeyError, ValueError):
        return result
    for row in payload.get('data', []):
        source = row.get('name')
        if source in fields:
            value = numeric(row)
            if value is not None and source == 'ig_reels_avg_watch_time':
                value = value / 1000
            result[fields[source]] = value
    return result


def item(row, platform, kind, stats):
    return dict(id=row['id'], platform=platform, kind=kind, publishedAt=row['timestamp'],
                url=row.get('permalink'), title=(row.get('caption') or row.get('text') or '').strip()[:180],
                metrics=stats)


def instagram(env, now, start):
    fetch = graph('https://graph.instagram.com/v25.0', env.get('INSTAGRAM_ACCESS_TOKEN'))
    account = env['INSTAGRAM_USER_ID']
    profile = fetch(account, fields='username,followers_count')
    rows = fetch(account + '/media', limit=100,
                 fields='id,media_type,media_product_type,timestamp,permalink,caption,comments_count,like_count')['data']
    pending = []
    reel_count = 0
    carousel_included = False
    for row in sorted(rows, key=lambda r: datetime.fromisoformat(r['timestamp']), reverse=True):
        old = datetime.fromisoformat(row['timestamp']) < start
        if row.get('media_product_type') == 'REELS':
            if reel_count < 10:
                pending.append((row, 'reel'))
            reel_count += 1
        elif row.get('media_type') == 'CAROUSEL_ALBUM':
            if not carousel_included or not old:
                pending.append((row, 'carousel'))
            carousel_included = True
        elif not old:
            pending.append((row, 'post'))

    active = recent(fetch, account + '/stories', now - timedelta(days=1), now,
                    fields='id,timestamp,permalink')
    stories = recorded_instagram_stories(start, now)
    stories.update((key, stories.get(key, {}) | row) for key, row in active.items())
    pending.extend((row, 'story') for row in stories.values())

    def collect(pair):
        row, kind = pair
        fields = {'views': 'views', 'reach': 'reach', 'shares': 'shares'} if kind == 'story' else IG_COMMON
        base = insights(fetch, row['id'], fields)
        additional = dict.fromkeys(IG_EXTENDED[kind].values())
        if kind != 'story' or row['id'] in active:
            additional = insights(fetch, row['id'], IG_EXTENDED[kind])
            if kind == 'story':
                for api_field, label in IG_EXTENDED[kind].items():
                    if additional[label] is None:
                        additional.update(insights(fetch, row['id'], {api_field: label}))
        for key, api_key in (('comments', 'comments_count'), ('likes', 'like_count')):
            if base.get(key) is None and type(row.get(api_key)) is int:
                base[key] = row[api_key]
        archived = row.get('metrics', {})
        merged = base | additional
        for name, value in archived.items():
            if merged.get(name) is None:
                merged[name] = value
        return item(row, 'instagram', kind, merged)

    with ThreadPoolExecutor(max_workers=5) as executor:
        posts = list(executor.map(collect, pending))
    return dict(platform='instagram', account=profile['username'], followers=profile.get('followers_count')), posts


def threads(env, start, end):
    fetch = graph('https://graph.threads.net/v1.0', env.get('THREADS_ACCESS_TOKEN'))
    username = fetch('me', fields='username')['username']
    account = fetch('me/threads_insights', metric='followers_count')['data'][0]['total_value']['value']
    fields = 'id,timestamp,is_reply,root_post,replied_to,permalink,text'
    extra = dict(since=int(start.timestamp()), until=int(end.timestamp()), fields=fields)
    roots = recent(fetch, 'me/threads', start, end, **extra)
    replies = recent(fetch, 'me/replies', start, end, **extra)
    root_ids = {(row.get('root_post') or {}).get('id') for row in replies.values()}
    unknowns = root_ids - roots.keys() - {None}

    def same_author(root):
        try:
            return fetch(root, fields='username').get('username') == username
        except ValueError:
            return None

    with ThreadPoolExecutor(max_workers=8) as executor:
        own_roots = set(roots) | {root for root, own in zip(unknowns, executor.map(same_author, unknowns)) if own}

        def collect(pair):
            row, kind = pair
            data = item(row, 'threads', kind, insights(fetch, row['id'], THREAD))
            data['rootId'] = (row.get('root_post') or {}).get('id')
            return data

        pending = [(row, 'thread') for row in roots.values() if row.get('is_reply') is False]
        pending += [(row, 'reply') for row in replies.values()
                    if (row.get('root_post') or {}).get('id') not in own_roots]
        posts = list(executor.map(collect, pending))
    return dict(platform='threads', account=username, followers=account), posts


def collect():
    env = environment('threads')
    now = datetime.now(ZONE)
    start = datetime.combine(now.date() - timedelta(days=4), time(), ZONE)
    with ThreadPoolExecutor() as executor:
        ig = executor.submit(instagram, env, now, start)
        th = executor.submit(threads, env, start, now)
        ig_account, ig_posts = ig.result()
        th_account, th_posts = th.result()
    registry = STATE.with_name('threads-report-dates.json')
    dates = json.loads(registry.read_text()) if registry.exists() else {}
    for post in th_posts:
        report_day = dates.get(post['id'])
        if report_day and post['kind'] == 'thread':
            post['reportingDate'] = report_day
    return dict(collectedAt=now.isoformat(), accounts=[ig_account, th_account],
                posts=sorted(ig_posts + th_posts, key=lambda x: datetime.fromisoformat(x['publishedAt']), reverse=True))


if __name__ == '__main__':
    snapshot = collect()
    atomic(STATE, snapshot)
    from collections import Counter
    print(dict(Counter(row['kind'] for row in snapshot['posts'])))
