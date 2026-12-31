### Talks, lectures, workshops and panels

{% for t in site.data.index.lectures -%}
- **{{ t.name }}** ({{ t.type | capitalize }}, {{ t.location }}, {{ t.year }}). {{ t.descr | strip_html | normalize_whitespace }}{% if t.youtube and t.youtube != '' %} [Video]({{ t.youtube }}).{% endif %}{% if t.slides and t.slides != '' %} [Slides]({% unless t.slides contains '://' %}{{ site.url }}{% endunless %}{{ t.slides }}).{% endif %}{% if t.website and t.website != '' %} [Event]({{ t.website }}).{% endif %}
{% endfor %}

### Hackathons

{% for h in site.data.index.hackathons -%}
- {{ h.name }} ({{ h.date }}, {{ h.location }}): {{ h.role }}{% if h.project_name %}, project [{{ h.project_name }}]({{ h.project_link }}){% endif %}{% if h.description %}. {{ h.description | replace: '<br>', ' ' | strip_html | normalize_whitespace }}{% endif %}{% if h.awards %}. Awards: {{ h.awards | join: '; ' }}{% endif %}
{% endfor %}

### Conferences attended

{% for c in site.data.index.conferences -%}
- {{ c.name }} ({{ c.location }}, {{ c.date }})
{% endfor %}
