"""python3 -m unittest pages/linkedin/test_make_linkedin.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import make_linkedin as m  # noqa: E402

PAGE_HTML = ('<script type="application/ld+json">{"author":{"interactionStatistic":{"@type":"InteractionCounter","interactionType":'
             '"http://schema.org/FollowAction","userInteractionCount":1162}},"interactionStatistic":[{"@type":"InteractionCounter",'
             '"interactionType":"http://schema.org/LikeAction","userInteractionCount":4},{"@type":"InteractionCounter",'
             '"interactionType":"https://schema.org/CommentAction","userInteractionCount":1}]}</script>')


class Stats(unittest.TestCase):
    def test_reads_likes_and_comments_not_followers(self):
        self.assertEqual(m.read_public("u", get=lambda u: PAGE_HTML), {"reactions": 4, "comments": 1})

    def test_falls_back_to_data_attributes(self):
        self.assertEqual(m.read_public("u", get=lambda u: '<a data-num-reactions="12">'), {"reactions": 12, "comments": 0})

    def test_sign_in_wall_gives_none(self):
        self.assertIsNone(m.read_public("u", get=lambda u: "<html>Sign in to LinkedIn</html>"))

    def test_only_linkedin_post_links(self):
        self.assertEqual(m.clean_url("https://www.linkedin.com/posts/hatem_x-activity-1-abc?utm_source=share"), "https://www.linkedin.com/posts/hatem_x-activity-1-abc")
        self.assertIsNone(m.clean_url("https://evil.example/posts/x"))
        self.assertIsNone(m.clean_url("https://www.linkedin.com/in/hatem"))


class Posts(unittest.TestCase):
    def test_every_bank_post_passes_its_checks(self):
        for p in m.bank():
            self.assertTrue(all(m.text_checks(p).values()), (p["id"], m.text_checks(p)))

    def test_bank_ids_are_unique_and_images_exist(self):
        posts = m.bank()
        self.assertEqual(len({p["id"] for p in posts}), len(posts))
        for p in posts:
            for s in p.get("scenes", []):
                d = s.get("data", {})
                for img in [d.get("img")] + d.get("imgs", []):
                    if img:
                        self.assertTrue((m.PAGE / "media" / img).exists(), (p["id"], img))

    def test_checks_catch_bad_posts(self):
        bad = {"kind": "tech", "text": "x" * 200 + "\nsee https://a.b #a #b #c #d", "comment": ""}
        c = m.text_checks(bad)
        self.assertFalse(c["hook_under_150"] or c["no_links_in_text"] or c["max_3_hashtags"] or c["has_comment"])

    def test_timeline_adds_up(self):
        post = {"kind": "build", "series": "YourTurn", "part": 2, "scenes": [{"type": "hook", "data": {}}, {"type": "points", "data": {"items": [1, 2]}}, {"type": "end", "dur": 2}]}
        tl = m.timeline(post)
        self.assertEqual([s["start"] for s in tl["scenes"]], [0, 3.2, 7.2])
        self.assertEqual((tl["total"], tl["chip"]), (9.2, "YourTurn · Part 2"))


class Chat(unittest.TestCase):
    def setUp(self):
        self.post = next(p for p in m.bank() if p["format"] == "image")
        self.item = {"title": self.post["title"], "text": self.post["text"], "comment": self.post.get("comment", ""), "format": "image",
                     "chat": [{"role": "you", "text": "Make it a video", "at": "x"}]}

    def answer(self, **post):
        new = {**self.post, **post}
        return lambda prompt, schema: {"reply": "Now a video.", "changed": True, "post": new}

    def test_message_reaches_claude_and_change_comes_back(self):
        seen = []
        scenes = [{"type": "hook", "data": {}}, {"type": "shot", "data": {"img": "yourturn/demo.webp"}}, {"type": "end", "data": {}}]
        def ask(prompt, schema):
            seen.append(prompt)
            return {"reply": "Now a video.", "changed": True, "post": {**self.post, "id": "other", "format": "video", "scenes": scenes}}
        reply, new = m.apply_chat(self.item, self.post, ask)
        self.assertIn("<chat>\nYOU: Make it a video", seen[0])
        self.assertEqual((reply, new["format"], new["id"], new["kind"]), ("Now a video.", "video", self.post["id"], self.post["kind"]))

    def test_question_changes_nothing(self):
        reply, new = m.apply_chat(self.item, self.post, lambda p, s: {"reply": "It is 4:5.", "changed": False})
        self.assertEqual((reply, new), ("It is 4:5.", None))

    def test_bad_change_is_refused(self):
        with self.assertRaises(ValueError):
            m.apply_chat(self.item, self.post, self.answer(scenes=[{"type": "shot", "data": {"img": "../../secret.webp"}}]))
        with self.assertRaises(ValueError):
            m.apply_chat(self.item, self.post, self.answer(text="x" * 200))
        with self.assertRaises(ValueError):
            m.apply_chat(self.item, self.post, self.answer(scenes=[{"type": "explode", "data": {}}]))


if __name__ == "__main__":
    unittest.main()
