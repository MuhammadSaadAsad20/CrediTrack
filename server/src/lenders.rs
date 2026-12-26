//! Lender Check: is this Lender on SECP's published list?

use crate::logic::{Day, name_key};
use serde::Serialize;

#[derive(Clone, Debug, Serialize)]
pub struct Lender {
    pub id: i64,
    pub app: String,
    pub company: String,
    pub category: String,
    /// approved, not_approved, removed or under_review
    pub status: String,
    /// Risky phone permissions it asks for: contacts, photos, sms
    pub permissions: Vec<String>,
    /// Invented for the demo story. The app always says so.
    pub demo: bool,
    pub updated: Day,
}

#[derive(Debug, Serialize)]
pub struct Verdict<'a> {
    pub licensed: bool,
    pub known: Option<&'a Lender>,
    /// An approved app with a near-identical name: fake apps copy real ones.
    pub similar: Option<&'a str>,
    /// Names to offer while typing. Empty once the name is settled.
    pub suggestions: Vec<&'a str>,
}

pub fn check<'a>(list: &'a [Lender], name: &str) -> Verdict<'a> {
    let q = name_key(name);
    let find = |approved: bool| list.iter().find(|l| (l.status == "approved") == approved && (name_key(&l.app) == q || (!l.company.is_empty() && name_key(&l.company) == q)));
    let known = if q.is_empty() { None } else { find(true).or_else(|| find(false)) };
    let approved = || list.iter().filter(|l| l.status == "approved");
    let suggestions: Vec<&str> = if known.is_some() || q.len() < 2 { vec![] } else { approved().filter(|l| name_key(&l.app).contains(&q)).map(|l| l.app.as_str()).take(4).collect() };
    let similar = if known.is_some() || q.len() < 5 { None } else { approved().filter(|l| !l.demo).find(|l| distance(&name_key(&l.app), &q) <= 2).map(|l| l.app.as_str()) };
    Verdict { licensed: known.is_some_and(|l| l.status == "approved"), known, similar, suggestions }
}

/// Edit distance: letters to add, drop or change to turn one name into the other.
fn distance(a: &str, b: &str) -> usize {
    let b = b.as_bytes();
    let mut row: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.bytes().enumerate() {
        let mut next = vec![i + 1];
        for (j, y) in b.iter().enumerate() {
            next.push((row[j + 1] + 1).min(next[j] + 1).min(row[j] + (x != *y) as usize));
        }
        row = next;
    }
    row[b.len()]
}
