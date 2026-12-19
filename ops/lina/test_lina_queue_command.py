import datetime
from types import SimpleNamespace as NS
import unittest

from lina_queue_command import command

OWNER = '12345'


def event(text='', owner=OWNER, reply=None, forwarded=False, room=None, platform='telegram'):
    room = room or owner
    source = NS(platform=NS(value=platform), user_id=owner, chat_id=room,
                chat_type='dm' if room == owner else 'group', thread_id=0)
    raw = NS(text=text, from_user=NS(id=int(owner), is_bot=False), date=datetime.datetime(
        2026, 12, 10, 23, tzinfo=datetime.timezone.utc), message_id=99,
        reply_to_message=reply, forward_origin='forwarded' if forwarded else None)
    return NS(raw_message=raw, source=source, reply_to_is_own_message=False, internal=False)


class QueueCommand(unittest.TestCase):
    def test_actual_format(self):
        e = event('Лина Запланируй тредс на 14:00:\n\nПараграф.\n\nВы согласны?', room='-1002422791606')
        e.source.thread_id = 27995
        self.assertEqual(command(e, OWNER), {
            'key': '-1002422791606:27995:99', 'platform':'threads', 'mode':'normal',
            'target':{'text':'Параграф.\n\nВы согласны?', 'create':True},
            'scheduledAt':'2026-12-11T14:00:00+02:00'})
        e.source.thread_id = 1
        self.assertIsNone(command(e, OWNER))

    def test_card_and_reply(self):
        link = 'https://kartakontenta.ru/content?material=784'
        for msg in ('Лина, опубликуй этот тред завтра в 10\n'+link, 'Запланируй Threads '+link+' на 10:00 завтра'):
            req = command(event(msg), OWNER)
            self.assertEqual(req['target'], {'id':784})
            self.assertEqual(req['scheduledAt'],'2026-12-12T10:00:00+02:00')
        reply = NS(from_user=NS(id=int(OWNER)),text='Текст ответа')
        self.assertEqual(command(event('Запланируй тредс на 16:00',reply=reply),OWNER)['target']['text'],reply.text)

    def test_rejections(self):
        msg = 'Запланируй тредс на 16:00:\nТекст'
        for e in [event(msg, owner='23'),event(msg,forwarded=True),event(msg,platform='other'),
                  event('Не '+msg),event('Запланируй тредс на 16:00?'),event('Запланируй тредс на 16:00'),
                  event('Запланируй тредс на 00:10:\nтекст'),event('Запланируй тредс на 36:00:\nтекст')]:
            self.assertNotIsInstance(command(e,OWNER),dict)


if __name__ == '__main__':
    unittest.main()
