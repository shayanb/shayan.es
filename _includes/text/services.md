{%- comment -%} The services of _data/services.yml as Markdown. include.voice: "third" writes about Shayan, otherwise in his own words. {%- endcomment -%}
{%- assign sv = site.data.services -%}
{% if include.voice == 'third' %}Alongside research and teaching, Shayan takes on consulting work in these areas.{% else %}{{ sv.intro }}{% endif %}

{% for s in sv.services -%}
- **{{ s.name }}.** {{ s.summary }}
{%- for e in s.evidence %}
  - {% if e.link %}[{{ e.text }}]({% unless e.link contains '://' %}{{ site.url }}{% endunless %}{{ e.link }}){% else %}{{ e.text }}{% endif %}
{%- endfor %}
{% endfor %}
{% if include.voice == 'third' %}To hire or ask: write to [{{ site.owner.email }}](mailto:{{ site.owner.email }}), or pick “Consulting Inquiry” at <{{ site.url }}{{ sv.contact_url }}>.{% else %}{{ sv.contact_text }} <{{ site.url }}{{ sv.contact_url }}>{% endif %}
