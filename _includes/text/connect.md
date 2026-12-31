{%- assign o = site.owner -%}
- Email: [{{ o.email }}](mailto:{{ o.email }})
{% if o.github %}- GitHub: <https://github.com/{{ o.github }}>
{% endif %}{% if o.linkedin %}- LinkedIn: <https://linkedin.com/in/{{ o.linkedin }}>
{% endif %}{% if o.twitter %}- X: <https://x.com/{{ o.twitter }}>
{% endif %}{% if o.google_scholar %}- Google Scholar: <https://scholar.google.com/citations?user={{ o.google_scholar }}>
{% endif %}{% if o.orcid %}- ORCID: <https://orcid.org/{{ o.orcid }}>
{% endif %}{% if o.keybase %}- Keybase: <https://keybase.io/{{ o.keybase }}>
{% endif %}{% if o.youtube %}- YouTube: <https://youtube.com/@{{ o.youtube }}>
{% endif %}{% if o.medium %}- Medium: <https://medium.com/@{{ o.medium }}>
{% endif %}{% if o.instagram %}- Instagram: <https://instagram.com/{{ o.instagram }}>
{% endif %}{% if o.stackoverflow %}- Stack Overflow: <https://stackoverflow.com/users/{{ o.stackoverflow }}>
{% endif %}
