{%- assign rows = site.data.index.audits | reverse -%}
A selected list of security reviews and public audits Shayan Eskandari worked on, newest first.

{% for a in rows -%}
- {{ a.year }}: {% if a.project-url and a.project-url != "" %}[{{ a.project | strip }}]({{ a.project-url }}){% else %}{{ a.project | strip }}{% endif %}{% if a.title %}, {{ a.title | strip }}{% endif %}{% if a.url and a.url != "" %} ([report]({{ a.url }})){% endif %}
{% endfor %}
{% if site.data.index.cve.size > 0 %}
### CVEs

{% for c in site.data.index.cve -%}
- [{{ c.CVE }}]({{ c.link }}) ({{ c.year }}, {{ c.name }})
{% endfor %}
{% endif %}
{%- assign tools = site.data.index.projects | where: 'security_tool', true -%}
{% if tools.size > 0 %}
### Security tooling

{% for p in tools -%}
- [{{ p.name }}]({{ p.website | default: p.github }}) ({{ p.year }})
{% endfor %}
{% endif %}
