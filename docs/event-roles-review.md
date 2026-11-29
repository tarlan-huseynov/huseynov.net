# Event roles: please review

Every published event states a role, because the project contract treats
attendance as not being a contribution. Only one event documents Tarlan's role
in its own public text; the rest are assigned by the default agreed with the
owner (Organizer for AWS User Group Baku events) and need confirming.

**How to correct one:** edit `roles` in `src/content/data/events.json`.
Allowed values: Organizer, Speaker, Workshop Facilitator, Moderator,
Community Contributor. Multiple roles are allowed with evidence. To hold an
event back entirely, set `publicationStatus` to `draft`.

| Date | Event | Role as published | Evidenced in source | Source |
|---|---|---|---|---|
| 2026-11-27 | Code Busters Workshop: From Commit to AWS Cloud, Powered by GitHub Actions | Speaker | no, assumed | [Luhive](https://luhive.com/c/azerbaijan-github-community/code-busters-worksop-from-commit-to-aws-cloud-powered-by-git) |
| 2026-11-14 | AWS Compute: From Virtual Machines to the Age of AI | Speaker | no, assumed | [Luhive](https://luhive.com/c/aws-oyu/aws-compute-from-virtual-machines-to-the-age) |
| 2026-10-17 | AWS Agentic Football Cup | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/316811025/) |
| 2026-06-06 | Workshop Series: Getting Started with Bedrock AgentCore | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/314944685/) |
| 2026-05-30 | Workshop Series: AWS General Immersion Day | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/314835444/) |
| 2026-04-25 | HackCafe: April Edition | Organizer | no, assumed | [Luhive](https://luhive.com/c/aws-baku/hackcafe-april-edition) |
| 2026-03-29 | HackCafé | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/313962945/) |
| 2026-03-28 | AWS Workshop: Taking Apps to the Edge | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/313713963/) |
| 2026-02-28 | DevOps & CloudOps without the Fluff | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/313562156/) |
| 2025-12-18 | Modern Container Workloads with ECS | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/312378212/) |
| 2025-10-09 | Builder's Journey with AWS Cloud | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/311183068/) |
| 2025-09-06 | AWS Builder Cards Game Day | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/310811847/) |
| 2025-07-29 | AWS Cloud Foundations Immersion Day | Organizer + Speaker | **yes** | [Meetup](https://www.meetup.com/aws-baku/events/310098102/) |
| 2025-07-12 | AWS Builder Cards Game Day | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/308629503/) |
| 2025-05-27 | AWS User Group Baku: Chapter Kickoff | Organizer | no, assumed | [Meetup](https://www.meetup.com/aws-baku/events/307780782/) |

## Not published

**TechFront Summit 2.0** (contract candidate, 2026-05-23) appears in no source
checked: not on meetup.com/aws-baku, not on any of the three luhive
communities. It is not in the dataset at all. Send a link and it can be added.

## Already corrected during discovery

- The AWS Edge workshop is **2026-03-28** and HackCafé is **2026-03-29**. The
  contract listed these as 2026-03-28 and 2026-03-29 respectively; both are
  confirmed, and they are adjacent days rather than one event.
- **HackCafe: April Edition** (2026-04-25) was not in the contract's candidate
  list and was found on luhive.
- **AWS Compute: From Virtual Machines to the Age of AI** (2026-11-14) is
  confirmed as having happened; the contract listed its occurrence as
  unverified.
- **Code Busters: From Commit to AWS Cloud** (2026-11-27) is the event the
  contract referred to as "Git Talks Azerbaijan, Code to Cloud using GitHub
  Actions". It is confirmed and co-hosted with the Azerbaijan GitHub Community.
